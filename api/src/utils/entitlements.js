import config from '../config/config.js';
import { STAFF_ROLES } from './roles.js';

export const isBillingEnabled = () => config.billingEnabled;

// Staff, paying users and, while billing is off, everyone: no tool is limited.
export const hasFullAccess = (user) =>
    !isBillingEnabled() || STAFF_ROLES.includes(user?.role) || Boolean(user?.isPremium());
