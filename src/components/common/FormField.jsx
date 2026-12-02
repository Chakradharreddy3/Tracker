export function FormField({
  id,
  label,
  error,
  hint,
  required = false,
  fullSpan = false,
  children,
}) {
  return (
    <div className={`form-field ${fullSpan ? 'full-span' : ''}`.trim()}>
      {label && (
        <label className="form-label" htmlFor={id}>
          {label}
          {required && <span className="text-danger"> *</span>}
        </label>
      )}
      {children}
      {error && (
        <span className="field-error" role="alert">
          {error}
        </span>
      )}
      {!error && hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}
