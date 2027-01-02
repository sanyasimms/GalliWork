import React from "react";
import Modal from "./ui/Modal";
import LocationPickerMap from "./LocationPickerMap";

/**
 * Modal wrapper around LocationPickerMap.
 * onConfirm(place) receives { name, address, lat, lng, type: "custom" }.
 */
export default function LocationPickerModal({ open, onClose, onConfirm, initial, title = "Pick a location on the map" }) {
  return (
    <Modal open={open} onClose={onClose} title={title} className="max-w-2xl">
      <div className="-mx-5 -mb-5 h-[420px] overflow-hidden">
        <LocationPickerMap
          initial={initial}
          onConfirm={(place) => { onConfirm(place); onClose(); }}
          onCancel={onClose}
        />
      </div>
    </Modal>
  );
}
