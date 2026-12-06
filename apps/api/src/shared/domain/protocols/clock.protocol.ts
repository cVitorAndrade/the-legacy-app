export abstract class Clock {
  abstract now(): Date;
  abstract nowMs(): number;
}
