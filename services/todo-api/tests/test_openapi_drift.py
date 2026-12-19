from pathlib import Path
from urllib.parse import unquote

import yaml

CONTRACT_PATH = Path(__file__).resolve().parents[3] / "contracts" / "openapi.yaml"
SCHEMA_ALIASES = {"Todo": "TodoResponse", "TodoList": "TodoListResponse"}
HTTP_METHODS = {"delete", "get", "head", "options", "patch", "post", "put", "trace"}


def resolve_references(value: object, document: dict[str, object]) -> object:
    if isinstance(value, dict):
        reference = value.get("$ref")
        if isinstance(reference, str):
            target: object = document
            for part in reference.removeprefix("#/").split("/"):
                if not isinstance(target, dict):
                    raise AssertionError(f"Invalid OpenAPI reference: {reference}")
                target = target[unquote(part.replace("~1", "/").replace("~0", "~"))]
            resolved = resolve_references(target, document)
            if isinstance(resolved, dict):
                resolved.update(
                    {
                        key: resolve_references(item, document)
                        for key, item in value.items()
                        if key != "$ref"
                    }
                )
            return resolved
        return {key: resolve_references(item, document) for key, item in value.items()}
    if isinstance(value, list):
        return [resolve_references(item, document) for item in value]
    return value


def normalize(value: object, *, property_map: bool = False) -> object:
    if isinstance(value, dict):
        normalized = {
            key: normalize(item, property_map=key == "properties")
            for key, item in value.items()
            if key not in {"operationId", "tags"} and (key != "title" or property_map)
        }
        if normalized.get("additionalProperties") is True:
            del normalized["additionalProperties"]
        options = normalized.get("anyOf")
        if isinstance(options, list):
            non_null_options = [option for option in options if option != {"type": "null"}]
            if len(non_null_options) == 1:
                return non_null_options[0]
        return normalized
    if isinstance(value, list):
        return [normalize(item) for item in value]
    return value


def normalized_paths(document: dict[str, object]) -> dict[str, object]:
    paths = document["paths"]
    assert isinstance(paths, dict)
    result: dict[str, object] = {}
    for path, path_item in paths.items():
        assert isinstance(path_item, dict)
        path_parameters = path_item.get("parameters", [])
        normalized_item: dict[str, object] = {}
        for method, operation in path_item.items():
            if method not in HTTP_METHODS:
                continue
            assert isinstance(operation, dict)
            operation = dict(operation)
            parameters = [*path_parameters, *operation.pop("parameters", [])]
            if parameters:
                operation["parameters"] = sorted(
                    (resolve_references(parameter, document) for parameter in parameters),
                    key=lambda parameter: (parameter["in"], parameter["name"]),  # type: ignore[index]
                )
            normalized_item[method] = normalize(resolve_references(operation, document))
        result[path] = normalized_item
    return result


def normalized_schemas(
    document: dict[str, object],
    generated: dict[str, object],
) -> dict[str, object]:
    expected_components = document["components"]
    assert isinstance(expected_components, dict)
    expected_schemas = expected_components["schemas"]
    assert isinstance(expected_schemas, dict)

    generated_components = generated["components"]
    generated_schemas = generated_components["schemas"]
    return {
        name: normalize(
            resolve_references(
                generated_schemas[SCHEMA_ALIASES.get(name, name)],
                generated,
            )
        )
        for name in expected_schemas
    }


def test_generated_openapi_matches_committed_contract() -> None:
    from src.app import app

    contract = yaml.safe_load(CONTRACT_PATH.read_text(encoding="utf-8"))
    generated = app.openapi()

    security_schemes = generated["components"]["securitySchemes"]
    assert security_schemes["BearerAuth"] == {"type": "http", "scheme": "bearer"}
    for path in ("/v1/todos", "/v1/todos/{todoId}"):
        for operation in generated["paths"][path].values():
            if not isinstance(operation, dict) or "responses" not in operation:
                continue
            assert operation["security"] == [{"BearerAuth": []}]
            responses = operation["responses"]
            for status_code in ("401", "403", "503"):
                assert "application/problem+json" in responses[status_code]["content"]
            assert "WWW-Authenticate" in responses["401"]["headers"]
    for path in ("/health/live", "/health/ready"):
        assert "security" not in generated["paths"][path]["get"]

    assert generated["openapi"] == contract["openapi"]
    assert generated["info"] == contract["info"]
    assert normalized_paths(generated) == normalized_paths(contract)
    assert normalized_schemas(contract, generated) == {
        name: normalize(resolve_references(schema, contract))
        for name, schema in contract["components"]["schemas"].items()
    }
