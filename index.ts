import { registerWidget } from '@/widget/update';

registerWidget(); // before the app itself, so Android can redraw the widget while the app is closed

// eslint-disable-next-line import/first
import 'expo-router/entry';
