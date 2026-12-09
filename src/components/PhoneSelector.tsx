import React, { useMemo, useState } from 'react';
import type { PhoneRecord } from '../data/schema';

interface PhoneSelectorProps {
  id: string;
  label: string;
  phones: PhoneRecord[];
  selectedId: string;
  excludedId: string;
  onSelect: (id: string) => void;
}

export const PhoneSelector: React.FC<PhoneSelectorProps> = ({
  id,
  label,
  phones,
  selectedId,
  excludedId,
  onSelect,
}) => {
  const [query, setQuery] = useState('');

  const filteredPhones = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return phones;
    return phones.filter(
      (p) =>
        p.model.toLowerCase().includes(q) ||
        p.variant.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q)
    );
  }, [phones, query]);

  const selectedPhone = phones.find((p) => p.id === selectedId);

  return (
    <div className="phone-selector">
      <label htmlFor={id} className="phone-selector__label">
        {label}
      </label>

      {phones.length > 2 && (
        <input
          type="search"
          className="phone-selector__search"
          aria-label={`Filter ${label}`}
          placeholder="Search model or variant..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}

      <select
        id={id}
        className="phone-selector__select"
        value={selectedId}
        onChange={(e) => onSelect(e.target.value)}
      >
        {filteredPhones.map((phone) => {
          const isOtherSelected = phone.id === excludedId;
          return (
            <option
              key={phone.id}
              value={phone.id}
              disabled={isOtherSelected}
            >
              {phone.model} — {phone.variant}
              {isOtherSelected ? ' (selected in other slot)' : ''}
            </option>
          );
        })}
      </select>

      {selectedPhone && (
        <div className="phone-selector__meta">
          Variant: <strong>{selectedPhone.variant}</strong>
        </div>
      )}
    </div>
  );
};
