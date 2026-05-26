import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!DOCTYPE html>');
globalThis.window = dom.window as unknown as Window & typeof globalThis;
globalThis.document = dom.window.document;

const { default: DOMPurify } = await import('dompurify');
(globalThis.window as unknown as Record<string, unknown>).DOMPurify = DOMPurify(dom.window);
