import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './MotionVideo.jsx';
import './styles.css';

const params = new URLSearchParams(window.location.search);
const format = params.get('format') === 'vertical' ? 'vertical' : 'square';
const capture = params.get('capture') === '1';
const fps = Number(params.get('fps')) || 30;

export const VIDEO_FPS = fps;

document.body.className = capture ? 'capture' : 'preview';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App format={format} capture={capture} fps={fps} />
  </React.StrictMode>,
);
