/*
From Uiverse.io by JaydipPrajapati1910 - https://uiverse.io/JaydipPrajapati1910/brave-rattlesnake-29
MIT License, Copyright (c) JaydipPrajapati1910 (Jaydip Prajapati)
*/

"use client";

import styles from "@/components/ui/ViewModeSwitch.module.css";

export interface ViewModeSwitchProps {
  value: "2d" | "3d";
  onChange: (next: "2d" | "3d") => void;
}

export function ViewModeSwitch({ value, onChange }: ViewModeSwitchProps) {
  const is3D = value === "3d";
  const label = is3D ? "Chế độ 3D (bấm để chuyển sang 2D)" : "Chế độ 2D (bấm để chuyển sang 3D)";

  return (
    <div className={styles.button} title={label}>
      <input
        type="checkbox"
        checked={is3D}
        onChange={(e) => onChange(e.target.checked ? "3d" : "2d")}
        aria-label="Chuyển chế độ hiển thị bàn cờ 2D hoặc 3D"
        className={styles.checkbox}
      />
      <div className={styles.knobs} aria-hidden="true" />
      <div className={styles.layer} aria-hidden="true" />
    </div>
  );
}
