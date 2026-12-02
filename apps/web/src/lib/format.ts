const dayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
const dateFormatter = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const clockFormatter = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
const dateTimeFormatter = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
export const todayIST = () => dayFormatter.format(new Date());
export const formatDate = (value: string) => dateFormatter.format(new Date(value.length === 10 ? `${value}T12:00:00+05:30` : value));
export const formatDateTime = (value: string) => dateTimeFormatter.format(new Date(value));
export const formatClock = (value: string) => clockFormatter.format(new Date(value)).toUpperCase();
export function formatTime(value: string) { const [hour, minute] = value.split(':').map(Number); return `${hour! % 12 || 12}:${String(minute).padStart(2, '0')} ${hour! >= 12 ? 'PM' : 'AM'}`; }
export const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';
