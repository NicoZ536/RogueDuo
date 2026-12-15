/// <reference types="vite-plugin-pwa/client" />
/**
 * The only module that touches the virtual service-worker module of vite-plugin-pwa. It is loaded lazily by
 * register.ts, so unit tests (which run without the PWA plugin) can import the PWA shell and mock this file.
 */
export { registerSW } from 'virtual:pwa-register';
