import '../css/admin.css';
import { definePlugin } from '@imajiner/admin-sdk';
import Calendar from './Calendar';

definePlugin({ pages: { 'Rental/Calendar': Calendar } });
