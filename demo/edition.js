// Demo edition: free play credits for partner demos. The balance starts at
// 10,000, is not saved, and refills for free when it runs out.
// The store app replaces this file with app/edition/edition.js.

export const BETS = [0.2, 0.5, 1, 2, 5, 10, 25, 50, 100, 250, 500];
export const DEFAULT_BET = 2;
export const fmt = (x) => x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const payout = (x) => x;

export const loadBalance = () => 10000;
export function saveBalance() {}

export function shortfall(game) {
  game.credit(10000);
  game.led('Topped up 10,000 play credits', true);
}

export const canStart = () => true;
export function started() {}
export function afterSpin() {}
