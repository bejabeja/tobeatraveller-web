import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { translateValidationMessage } from "@tobeatraveller/shared";
import SelectMenu from "./SelectMenu";
import "./InputForm.scss";

// `errorAction`: what they can do about the error, after its words.
// `counterFrom` (0 to 1): how full the field must be before the counter
// shows, so a form of short fields isn't a column of "4/50"s.
const InputFooter = ({ error, errorAction, errorId, field, maxLength, showCounter, counterFrom = 0 }) => {
  const { t } = useTranslation();
  const counterShown = Boolean(maxLength && showCounter) && (field.value?.length || 0) >= maxLength * counterFrom;
  if (!error && !counterShown) return null;
  return (
    <div className="input__footer">
      {error && (
        <div className="input__error" id={errorId} role="alert" aria-live="assertive">
          {translateValidationMessage(t, error.message)}
          {errorAction && <> {errorAction}</>}
        </div>
      )}
      {counterShown && (
        <span className={`input__counter${
          (field.value?.length || 0) >= maxLength ? " input__counter--at-limit" :
          (field.value?.length || 0) >= maxLength * 0.85 ? " input__counter--near-limit" : ""
        }`}>
          {field.value?.length || 0}/{maxLength}
        </span>
      )}
    </div>
  );
};

export const InputForm = ({
  label,
  name,
  control,
  error,
  type = "text",
  inputProps = {},
  required = false,
  maxLength,
  showCounter = true,
  prefix,
  right,
  autoComplete,
  placeholder,
  counterFrom,
  hint,
  errorAction,
}) => {
  const errorId = `${name}-error`;
  const hintId = `${name}-hint`;
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="input">
      <label htmlFor={name} className="input__label">
        {label}{required && <span className="input__required">*</span>}
      </label>
      <Controller
        name={name}
        control={control}
        render={({ field }) => (
          <>
            {prefix ? (
              <div className="input__prefix-wrapper">
                <span className="input__prefix">{prefix}</span>
                <input
                  id={name}
                  type={type}
                  autoComplete={autoComplete}
                  placeholder={placeholder}
                  {...field}
                  {...inputProps}
                  maxLength={maxLength}
                  className={`input__field input__field--with-prefix ${error ? "input__field--invalid" : ""}`}
                  aria-invalid={!!error}
                  aria-describedby={describedBy}
                />
              </div>
            ) : right !== undefined ? (
              <div className="input__right-wrapper">
                <input
                  id={name}
                  type={type}
                  autoComplete={autoComplete}
                  placeholder={placeholder}
                  {...field}
                  {...inputProps}
                  maxLength={maxLength}
                  className={`input__field input__field--with-right ${error ? "input__field--invalid" : ""}`}
                  aria-invalid={!!error}
                  aria-describedby={describedBy}
                />
                {right && <div className="input__right">{right}</div>}
              </div>
            ) : (
              <input
                id={name}
                type={type}
                autoComplete={autoComplete}
                placeholder={placeholder}
                {...field}
                {...inputProps}
                maxLength={maxLength}
                className={`input__field ${error ? "input__field--invalid" : ""}`}
                aria-invalid={!!error}
                aria-describedby={describedBy}
              />
            )}
            <InputFooter error={error} errorAction={errorAction} errorId={errorId} field={field} maxLength={maxLength} showCounter={showCounter} counterFrom={counterFrom} />
            {hint && <p className="input__hint" id={hintId}>{hint}</p>}
          </>
        )}
      />
    </div>
  );
};

export const TextAreaForm = ({
  label,
  name,
  control,
  error,
  type = "text",
  required = false,
  maxLength,
  placeholder,
  counterFrom,
}) => {
  const errorId = `${name}-error`;

  return (
    <div className="input">
      <label htmlFor={name} className="input__label">
        {label}{required && <span className="input__required">*</span>}
      </label>
      <Controller
        name={name}
        control={control}
        render={({ field }) => (
          <>
            <textarea
              id={name}
              type={type}
              {...field}
              placeholder={placeholder}
              maxLength={maxLength}
              className={`input__field ${error ? "input__field--invalid" : ""}`}
              aria-invalid={!!error}
              aria-describedby={error ? errorId : undefined}
            />
            <InputFooter error={error} errorId={errorId} field={field} maxLength={maxLength} showCounter counterFrom={counterFrom} />
          </>
        )}
      />
    </div>
  );
};

export const DropdownForm = ({ label, name, control, error, options, required = false }) => {
  const { t } = useTranslation();
  const errorId = `${name}-error`;

  return (
    <div className="input">
      <label htmlFor={name} className="input__label">
        {label}{required && <span className="input__required">*</span>}
      </label>
      <Controller
        name={name}
        control={control}
        render={({ field }) => (
          <SelectMenu
            id={name}
            ariaLabel={label}
            ariaDescribedBy={error ? errorId : undefined}
            placeholder={t("common.selectOption")}
            options={options}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            fieldRef={field.ref}
            invalid={!!error}
          />
        )}
      />
      {error && (
        <div className="input__error" id={errorId} role="alert" aria-live="assertive">
          {translateValidationMessage(t, error.message)}
        </div>
      )}
    </div>
  );
};
