export class Calendar {
    private readonly dayFormat: Intl.DateTimeFormat;
    private readonly dateFormat: Intl.DateTimeFormat;
    private readonly timeFormat: Intl.DateTimeFormat;
    private readonly monthFormat: Intl.DateTimeFormat;

    constructor(timeZone: string) {
        this.dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
        this.dateFormat = new Intl.DateTimeFormat('es-ES', { timeZone, day: 'numeric', month: 'short', year: 'numeric' });
        this.timeFormat = new Intl.DateTimeFormat('es-ES', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
        this.monthFormat = new Intl.DateTimeFormat('es-ES', { timeZone, month: 'long', year: 'numeric' });
    }

    day(date: Date): string {
        return this.dayFormat.format(date);
    }

    month(date: Date): string {
        return this.day(date).slice(0, 7);
    }

    monthName(date: Date): string {
        return this.monthFormat.format(date);
    }

    time(date: Date): string {
        return this.timeFormat.format(date);
    }

    moment(date: Date): string {
        return `${this.dateFormat.format(date)}, ${this.time(date)}`;
    }
}
