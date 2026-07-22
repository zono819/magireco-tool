import React from 'react';
import { createRoot } from 'react-dom/client';
import { MagiRecoTool } from './MagiRecoTool';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MagiRecoTool />
  </React.StrictMode>
);
