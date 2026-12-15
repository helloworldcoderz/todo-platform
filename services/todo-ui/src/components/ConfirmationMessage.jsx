export default function ConfirmationMessage({ message }) {
  if (!message) return null;

  return (
    <p role="status" aria-live="polite">
      {message}
    </p>
  );
}
