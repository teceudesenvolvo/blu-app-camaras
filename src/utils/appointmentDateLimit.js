export const APPOINTMENT_DATE_LIMIT_MESSAGE =
  'Agendamentos podem ser feitos para até três meses à frente.';

export function getAppointmentDateMax(today = new Date()) {
  const monthIndex = today.getMonth() + 3;
  const year = today.getFullYear() + Math.floor(monthIndex / 12);
  const month = monthIndex % 12;
  const day = Math.min(
    today.getDate(),
    new Date(year, month + 1, 0).getDate(),
  );
  return new Date(year, month, day, 23, 59, 59, 999);
}

export function getAppointmentDateLimitMessage(value, today = new Date()) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  const selected = new Date(date);
  selected.setHours(0, 0, 0, 0);
  const maxDate = getAppointmentDateMax(today);
  maxDate.setHours(23, 59, 59, 999);
  return selected > maxDate ? APPOINTMENT_DATE_LIMIT_MESSAGE : '';
}
