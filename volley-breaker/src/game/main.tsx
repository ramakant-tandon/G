import { initLogger } from './game/logger';
initLogger(import.meta.env.VITE_DEV_MENU === 'true' || import.meta.env.DEV);
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);
