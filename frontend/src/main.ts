import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { applyStoredLanguageToDocument } from './app/core/language.service';

// Set <html lang/dir> before Angular starts, so Material's Directionality
// (read once at startup) and every overlay pick up the right direction.
applyStoredLanguageToDocument();

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
