import { ITEMS } from '../js/items.js';
import { checkItem } from './helpers.mjs';

checkItem(ITEMS.find(i => i.id === 'clock'));
