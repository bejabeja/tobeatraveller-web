import { describe, expect, it } from 'vitest';
import { tripCost } from './tripCost.js';

const WEEK = { kilometres: 1200, consumption: 9, fuelPrice: 1.55, nights: 7, sleepPrice: 18, foodPrice: 30 };

describe('tripCost', () => {
    it('adds up the fuel, the nights and the meals', () => {
        expect(tripCost(WEEK)).toEqual({ fuel: 167, sleep: 126, food: 210, total: 503, perDay: 72 });
    });

    it('counts the meals of a day out without a night', () => {
        expect(tripCost({ ...WEEK, nights: 0 })).toEqual({ fuel: 167, sleep: 0, food: 30, total: 197, perDay: 197 });
    });

    it('takes an empty box as nothing spent', () => {
        expect(tripCost({ ...WEEK, kilometres: null, sleepPrice: null })).toMatchObject({ fuel: 0, sleep: 0, total: 210 });
    });

    it('shows a total that is the sum of the parts shown', () => {
        const { fuel, sleep, food, total } = tripCost({ ...WEEK, nights: 3, sleepPrice: 10.5, foodPrice: 10.5 });

        expect(total).toBe(fuel + sleep + food);
    });
});
