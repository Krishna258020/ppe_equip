import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatDate(date) {
  if (!date) return '';
  const d = new Date(date);
  return d.toLocaleDateString('en-US', { 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric' 
  });
}

export function formatDateTime(date) {
  if (!date) return '';
  const d = new Date(date);
  return d.toLocaleString('en-US', { 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function getInitials(name) {
  if (!name) return 'U';
  return name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function getRoleColor(role) {
  const colors = {
    admin: 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300',
    doctor: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
    nurse: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
    patient: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
  };
  return colors[role] || colors.patient;
}

export function getPPEColor(item) {
  const colors = {
    mask: 'bg-green-100 text-green-700',
    face_shield: 'bg-blue-100 text-blue-700',
    gloves: 'bg-yellow-100 text-yellow-700',
    gown: 'bg-purple-100 text-purple-700',
    goggles: 'bg-pink-100 text-pink-700'
  };
  return colors[item] || 'bg-gray-100 text-gray-700';
}
