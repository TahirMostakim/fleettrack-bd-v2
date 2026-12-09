import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import {ScreenErrorBoundary} from './ScreenErrorBoundary';
import './styles.css';
import './premium.css';
import './brand-logo.css';
import './form-legibility.css';
createRoot(document.getElementById('root')!).render(<React.StrictMode><ScreenErrorBoundary><App/></ScreenErrorBoundary></React.StrictMode>);