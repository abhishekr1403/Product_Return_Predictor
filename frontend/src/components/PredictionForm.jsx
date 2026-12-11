import { useRef, useState } from 'react';
import {
  ArrowRight, ChevronDown, FlaskConical, LoaderCircle, Package, SlidersHorizontal,
} from 'lucide-react';
import { Button } from './ui/button.jsx';
import { BRANDS, FULFILLMENT_TYPES, PAYMENT_METHODS } from '../constants.js';
import {
  exampleOrder, extraFields, orderFields, orderFlags, prepareOrder, rangeLabel,
  validateField,
} from '../prediction-fields.js';

const optionLists = {
  brand: BRANDS,
  fulfillment_type: FULFILLMENT_TYPES,
  payment_method: PAYMENT_METHODS,
};
const fields = [...orderFields, ...extraFields];

function Field({ field, value, options, range, error, required, disabled, onChange, onBlur }) {
  const { id, label, numeric, whole, unit } = field;
  const messageId = range || error ? `${id}-message` : undefined;
  const shared = {
    id, name: id, value: value ?? '', required, disabled,
    onChange: event => onChange(id, event.target.value),
    onBlur: event => onBlur(field, event.currentTarget.validity.badInput),
    'aria-invalid': Boolean(error),
    'aria-describedby': messageId,
  };

  return (
    <div className="field">
      <label htmlFor={id}>{label}{required && <span className="required-mark" aria-hidden="true"> *</span>}</label>
      <div className="control">
        {numeric ? (
          <>
            <input {...shared} type="number" min={range?.[0]} max={range?.[1]}
              step={whole ? 1 : 'any'} inputMode={whole ? 'numeric' : 'decimal'}
              placeholder={required ? 'Enter amount' : 'Optional'} />
            {unit && <span className="control-unit" aria-hidden="true">{unit}</span>}
          </>
        ) : (
          <>
            <select {...shared}>
              <option value="">{disabled ? 'Choose a category first' : `Select ${label.toLowerCase()}`}</option>
              {options.map(option => (
                <option value={option} key={option}>
                  {id === 'brand' ? option.replace('_', ' ') : option}
                </option>
              ))}
            </select>
            <ChevronDown className="control-icon" size={15} aria-hidden="true" />
          </>
        )}
      </div>
      {messageId && <p id={messageId} className={error ? 'field-message field-error' : 'field-message'}
        aria-live="polite">{error || `Range ${rangeLabel(range)}`}</p>}
    </div>
  );
}

export default function PredictionForm({ modelInfo, isPredicting, onPredict, onEdit }) {
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [submitMessage, setSubmitMessage] = useState('');
  const formRef = useRef(null);
  const detailsRef = useRef(null);

  function changeField(id, value) {
    const next = { ...values, [id]: value };
    if (id === 'product_category') next.sub_category = '';
    setValues(next);
    setErrors(previous => {
      const updated = { ...previous };
      const field = fields.find(candidate => candidate.id === id);
      const range = modelInfo?.input_ranges[id];
      if (field && modelInfo && (updated[id] || (range && Number(value) > range[1]))) {
        updated[id] = validateField(field, next, modelInfo);
      }
      if (id === 'product_category') delete updated.sub_category;
      return updated;
    });
    setSubmitMessage('');
    onEdit();
  }

  function validateOnBlur(field, badInput) {
    if (!modelInfo) return;
    setErrors(previous => ({
      ...previous,
      [field.id]: badInput ? 'Enter a number.' : validateField(field, values, modelInfo),
    }));
  }

  function focusError(fieldErrors) {
    const first = fields.find(field => fieldErrors[field.id]);
    if (!first) return;
    if (extraFields.includes(first)) detailsRef.current.open = true;
    formRef.current.elements.namedItem(first.id)?.focus();
  }

  function loadExample() {
    setValues({ ...exampleOrder });
    setErrors({});
    setSubmitMessage('');
    onEdit();
  }

  async function submit(event) {
    event.preventDefault();
    if (!modelInfo || isPredicting) return;
    const { errors: fieldErrors, payload } = prepareOrder(values, modelInfo);
    for (const field of fields) {
      if (field.numeric && formRef.current.elements.namedItem(field.id).validity.badInput) {
        fieldErrors[field.id] = 'Enter a number.';
      }
    }
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length) {
      setSubmitMessage('Correct the highlighted fields to continue.');
      focusError(fieldErrors);
      return;
    }
    setSubmitMessage('');
    try {
      await onPredict(payload);
    } catch (error) {
      const rejectedFields = error.fieldErrors ?? {};
      setErrors(rejectedFields);
      setSubmitMessage(Object.keys(rejectedFields).length
        ? 'Review the highlighted fields and try again.'
        : error.message || 'The prediction could not be completed. Try again.');
      requestAnimationFrame(() => focusError(rejectedFields));
    }
  }

  function renderField(field, required = false) {
    let options = optionLists[field.id] ?? [];
    if (field.id === 'product_category') options = Object.keys(modelInfo?.subcategories ?? {});
    if (field.id === 'sub_category') options = modelInfo?.subcategories[values.product_category] ?? [];
    return (
      <Field key={field.id} field={field} value={values[field.id]} required={required}
        options={options} range={modelInfo?.input_ranges[field.id]} error={errors[field.id]}
        disabled={field.id === 'sub_category' && !values.product_category}
        onChange={changeField} onBlur={validateOnBlur} />
    );
  }

  return (
    <form ref={formRef} className="card order-card" onSubmit={submit} noValidate aria-labelledby="order-title">
      <header className="card-heading">
        <div className="card-heading-title">
          <span className="section-icon"><Package size={20} aria-hidden="true" /></span>
          <div><h2 id="order-title">Order details</h2><p>Enter the details available before shipping.</p></div>
        </div>
        <Button type="button" variant="outline" onClick={loadExample} disabled={!modelInfo || isPredicting}>
          <FlaskConical size={15} aria-hidden="true" /> Load example
        </Button>
      </header>
      <fieldset className="card-fields" disabled={!modelInfo || isPredicting}>
        <legend className="sr-only">Order information</legend>
        <div className="field-grid">{orderFields.map(field => renderField(field, true))}</div>
        <details className="advanced" ref={detailsRef}>
          <summary>
            <SlidersHorizontal size={16} aria-hidden="true" />
            <span>Optional details <small>Product, seller, and shipping</small></span>
            <ChevronDown className="disclosure-icon" size={16} aria-hidden="true" />
          </summary>
          <div className="advanced-body">
            <p className="helper">Blank values use training medians. Return and defect rates use fractions, such as 0.12 for 12%.</p>
            <div className="field-grid">{extraFields.map(field => renderField(field))}</div>
            <div className="flags">{orderFlags.map(([id, label]) => (
              <label key={id}><input id={id} type="checkbox" checked={Boolean(values[id])}
                onChange={event => changeField(id, event.target.checked)} />{label}</label>
            ))}</div>
          </div>
        </details>
      </fieldset>
      <footer className="form-footer">
        <p className="form-status" role={submitMessage ? 'alert' : undefined}>
          {submitMessage || '* Required fields'}
        </p>
        <Button type="submit" disabled={!modelInfo || isPredicting}>
          {isPredicting ? <><LoaderCircle className="spinner" size={17} aria-hidden="true" /> Predicting…</>
            : <>Predict return risk <ArrowRight size={17} aria-hidden="true" /></>}
        </Button>
      </footer>
    </form>
  );
}
