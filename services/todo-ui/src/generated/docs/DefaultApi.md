# TodoApi.DefaultApi

All URIs are relative to *http://localhost*

Method | HTTP request | Description
------------- | ------------- | -------------
[**healthLiveGet**](DefaultApi.md#healthLiveGet) | **GET** /health/live | Health live
[**healthReadyGet**](DefaultApi.md#healthReadyGet) | **GET** /health/ready | Health ready
[**v1TodosGet**](DefaultApi.md#v1TodosGet) | **GET** /v1/todos | List owned todos
[**v1TodosPost**](DefaultApi.md#v1TodosPost) | **POST** /v1/todos | Create a todo
[**v1TodosTodoIdDelete**](DefaultApi.md#v1TodosTodoIdDelete) | **DELETE** /v1/todos/{todoId} | Permanently delete an owned todo
[**v1TodosTodoIdGet**](DefaultApi.md#v1TodosTodoIdGet) | **GET** /v1/todos/{todoId} | Get an owned todo
[**v1TodosTodoIdPatch**](DefaultApi.md#v1TodosTodoIdPatch) | **PATCH** /v1/todos/{todoId} | Partially update an owned todo



## healthLiveGet

> {String: String} healthLiveGet()

Health live

### Example

```javascript
import TodoApi from 'todo_api';

let apiInstance = new TodoApi.DefaultApi();
apiInstance.healthLiveGet().then((data) => {
  console.log('API called successfully. Returned data: ' + data);
}, (error) => {
  console.error(error);
});

```

### Parameters

This endpoint does not need any parameter.

### Return type

**{String: String}**

### Authorization

No authorization required

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: application/json


## healthReadyGet

> Object healthReadyGet()

Health ready

### Example

```javascript
import TodoApi from 'todo_api';

let apiInstance = new TodoApi.DefaultApi();
apiInstance.healthReadyGet().then((data) => {
  console.log('API called successfully. Returned data: ' + data);
}, (error) => {
  console.error(error);
});

```

### Parameters

This endpoint does not need any parameter.

### Return type

**Object**

### Authorization

No authorization required

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: application/json


## v1TodosGet

> TodoList v1TodosGet(opts)

List owned todos

### Example

```javascript
import TodoApi from 'todo_api';
let defaultClient = TodoApi.ApiClient.instance;
// Configure Bearer access token for authorization: BearerAuth
let BearerAuth = defaultClient.authentications['BearerAuth'];
BearerAuth.accessToken = "YOUR ACCESS TOKEN"

let apiInstance = new TodoApi.DefaultApi();
let opts = {
  'offset': 0, // Number | 
  'limit': 10, // Number | 
  'status': new TodoApi.TodoStatus(), // TodoStatus | 
  'search': "search_example", // String | 
  'sort': "'created_at'", // String | 
  'order': "'desc'" // String | 
};
apiInstance.v1TodosGet(opts).then((data) => {
  console.log('API called successfully. Returned data: ' + data);
}, (error) => {
  console.error(error);
});

```

### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **offset** | **Number**|  | [optional] [default to 0]
 **limit** | **Number**|  | [optional] [default to 10]
 **status** | [**TodoStatus**](.md)|  | [optional] 
 **search** | **String**|  | [optional] 
 **sort** | **String**|  | [optional] [default to &#39;created_at&#39;]
 **order** | **String**|  | [optional] [default to &#39;desc&#39;]

### Return type

[**TodoList**](TodoList.md)

### Authorization

[BearerAuth](../README.md#BearerAuth)

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: application/json, application/problem+json


## v1TodosPost

> Todo v1TodosPost(todoCreate)

Create a todo

### Example

```javascript
import TodoApi from 'todo_api';
let defaultClient = TodoApi.ApiClient.instance;
// Configure Bearer access token for authorization: BearerAuth
let BearerAuth = defaultClient.authentications['BearerAuth'];
BearerAuth.accessToken = "YOUR ACCESS TOKEN"

let apiInstance = new TodoApi.DefaultApi();
let todoCreate = new TodoApi.TodoCreate(); // TodoCreate | 
apiInstance.v1TodosPost(todoCreate).then((data) => {
  console.log('API called successfully. Returned data: ' + data);
}, (error) => {
  console.error(error);
});

```

### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **todoCreate** | [**TodoCreate**](TodoCreate.md)|  | 

### Return type

[**Todo**](Todo.md)

### Authorization

[BearerAuth](../README.md#BearerAuth)

### HTTP request headers

- **Content-Type**: application/json
- **Accept**: application/json, application/problem+json


## v1TodosTodoIdDelete

> v1TodosTodoIdDelete(todoId)

Permanently delete an owned todo

### Example

```javascript
import TodoApi from 'todo_api';
let defaultClient = TodoApi.ApiClient.instance;
// Configure Bearer access token for authorization: BearerAuth
let BearerAuth = defaultClient.authentications['BearerAuth'];
BearerAuth.accessToken = "YOUR ACCESS TOKEN"

let apiInstance = new TodoApi.DefaultApi();
let todoId = "todoId_example"; // String | 
apiInstance.v1TodosTodoIdDelete(todoId).then(() => {
  console.log('API called successfully.');
}, (error) => {
  console.error(error);
});

```

### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **todoId** | **String**|  | 

### Return type

null (empty response body)

### Authorization

[BearerAuth](../README.md#BearerAuth)

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: application/problem+json


## v1TodosTodoIdGet

> Todo v1TodosTodoIdGet(todoId)

Get an owned todo

### Example

```javascript
import TodoApi from 'todo_api';
let defaultClient = TodoApi.ApiClient.instance;
// Configure Bearer access token for authorization: BearerAuth
let BearerAuth = defaultClient.authentications['BearerAuth'];
BearerAuth.accessToken = "YOUR ACCESS TOKEN"

let apiInstance = new TodoApi.DefaultApi();
let todoId = "todoId_example"; // String | 
apiInstance.v1TodosTodoIdGet(todoId).then((data) => {
  console.log('API called successfully. Returned data: ' + data);
}, (error) => {
  console.error(error);
});

```

### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **todoId** | **String**|  | 

### Return type

[**Todo**](Todo.md)

### Authorization

[BearerAuth](../README.md#BearerAuth)

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: application/json, application/problem+json


## v1TodosTodoIdPatch

> Todo v1TodosTodoIdPatch(todoId, todoUpdate)

Partially update an owned todo

### Example

```javascript
import TodoApi from 'todo_api';
let defaultClient = TodoApi.ApiClient.instance;
// Configure Bearer access token for authorization: BearerAuth
let BearerAuth = defaultClient.authentications['BearerAuth'];
BearerAuth.accessToken = "YOUR ACCESS TOKEN"

let apiInstance = new TodoApi.DefaultApi();
let todoId = "todoId_example"; // String | 
let todoUpdate = new TodoApi.TodoUpdate(); // TodoUpdate | 
apiInstance.v1TodosTodoIdPatch(todoId, todoUpdate).then((data) => {
  console.log('API called successfully. Returned data: ' + data);
}, (error) => {
  console.error(error);
});

```

### Parameters


Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **todoId** | **String**|  | 
 **todoUpdate** | [**TodoUpdate**](TodoUpdate.md)|  | 

### Return type

[**Todo**](Todo.md)

### Authorization

[BearerAuth](../README.md#BearerAuth)

### HTTP request headers

- **Content-Type**: application/json
- **Accept**: application/json, application/problem+json

