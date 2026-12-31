import '../css/admin.css';
import { definePlugin } from '@imajiner/admin-sdk';
import Booking from './Booking';
import Calendar from './Calendar';

definePlugin({ pages: { 'Rental/Calendar': Calendar, 'Rental/Booking': Booking } });
