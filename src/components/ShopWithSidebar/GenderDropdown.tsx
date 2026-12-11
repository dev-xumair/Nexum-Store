import React from "react";
import { useState } from "react";

const genders = ["Male", "Female", "Other"] as const;
type Gender = "Male" | "Female" | "Other";

interface GenderDropdownProps {
  selectedGender: Gender;
  onSelect: (gender: Gender) => void;
}

export const GenderDropdown = ({
  selectedGender,
  onSelect,
}: GenderDropdownProps) => {
  const [open, setOpen] = useState(false);

  const handleSelect = (gender: Gender) => {
    onSelect(gender);
    setOpen(false);
  };

  return (
    <div>
      <button onClick={setOpen(true)}>{selectedGender}</button>
      {open && (
        <ul>
          {genders.map((gender) => {
            return (
              <li
                key={gender}
                onClick={() => {
                  handleSelect(gender);
                }}
              >
                {gender}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
