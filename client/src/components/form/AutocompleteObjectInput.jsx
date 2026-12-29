import { debounce } from "lodash";
import { useCallback, useEffect, useRef, useState } from "react";
import { Controller } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { translateValidationMessage, placeName } from "@tobeatraveller/shared";
import { useGeocodeSearch } from "../../hooks/useGeocodeSearch";
import { useCurrentLocation } from "../../hooks/useCurrentLocation";
import SuggestionField from "./SuggestionField";
import UseCurrentLocationButton from "./UseCurrentLocationButton";
import "./InputForm.scss";

// What is being typed is left as it is: only a place chosen from the list has a label.
const shownValue = (place) => (place?.label ? placeName(place) : place?.name ?? "");

const AutocompleteObjectInput = ({
  label,
  name,
  control,
  error,
  disabled = false,
  required = false,
  placeholder,
}) => {
  const { t } = useTranslation();
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const { searchPlaces, reverseGeocode } = useGeocodeSearch();
  const { getCurrentLocation, getLocationIfPermitted, loading: locating } = useCurrentLocation();
  const inputRef = useRef(null);
  const dropdownRef = useRef(null);

  const debouncedSearch = useRef(
    debounce(async (val) => {
      if (val.length >= 3) {
        setIsLoading(true);
        const bias = await getLocationIfPermitted();
        const results = await searchPlaces(val, bias);
        setSuggestions(results);
        setIsLoading(false);
      } else {
        setSuggestions([]);
        setIsLoading(false);
      }
    }, 600)
  ).current;

  useEffect(() => {
    return () => {
      debouncedSearch.cancel();
    };
  }, [debouncedSearch]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setSuggestions([]);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleInputChange = useCallback(
    (val, onChange) => {
      onChange({ name: val });
      debouncedSearch(val);
    },
    [debouncedSearch]
  );

  const handleSuggestionClick = useCallback((place, onChange) => {
    debouncedSearch.cancel();
    onChange(place);
    setSuggestions([]);
  }, [debouncedSearch]);

  const handleUseCurrentLocation = useCallback(async (onChange) => {
    let coords;
    try {
      coords = await getCurrentLocation();
    } catch {
      toast.error(t("common.locationPermissionDeniedToast"));
      return;
    }
    try {
      const place = await reverseGeocode(coords);
      if (place) {
        debouncedSearch.cancel();
        onChange(place);
        setSuggestions([]);
      } else {
        toast.error(t("common.locationErrorToast"));
      }
    } catch {
      toast.error(t("common.locationErrorToast"));
    }
  }, [getCurrentLocation, reverseGeocode, debouncedSearch, t]);

  const shouldShowDropdown =
    inputRef.current?.value.length >= 3 &&
    (isLoading || suggestions.length > 0);

  return (
    <div className="autocomplete-input" ref={dropdownRef}>
      <label htmlFor={name} className="input__label">
        {label}{required && <span className="input__required">*</span>}
      </label>
      <Controller
        name={name}
        control={control}
        render={({ field }) => (
          <>
            <SuggestionField
              id={name}
              value={shownValue(field.value)}
              onChange={(e) => handleInputChange(e.target.value, field.onChange)}
              placeholder={placeholder}
              className={`input__field ${error ? "input__field--invalid" : ""}`}
              aria-invalid={!!error}
              inputRef={inputRef}
              disabled={disabled}
              suggestions={suggestions}
              isLoading={isLoading}
              isOpen={shouldShowDropdown}
              onChoose={(place) => handleSuggestionClick(place, field.onChange)}
              onClose={() => setSuggestions([])}
              listLabel={label}
              footer={(
                <div className="input__footer">
                  <div className="input__error">
                    {error?.label
                      ? t("validation.destinationFromList")
                      : translateValidationMessage(t, error?.message)}
                  </div>
                </div>
              )}
            />
            {!disabled && !field.value?.name && (
              <UseCurrentLocationButton
                onClick={() => handleUseCurrentLocation(field.onChange)}
                loading={locating}
              />
            )}
          </>
        )}
      />
    </div>
  );
};

export default AutocompleteObjectInput;
