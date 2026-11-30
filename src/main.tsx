import '@fontsource/lobster-two/latin-700.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { createBackend } from './data';
import './styles.css';
import { AppProvider } from './ui/store';

const root = createRoot(document.getElementById('root')!);

createBackend()
  .then((backend) => root.render(
    <StrictMode>
      <BrowserRouter>
        <AppProvider backend={backend}><App /></AppProvider>
      </BrowserRouter>
    </StrictMode>,
  ))
  .catch((error) => {
    console.error(error);
    root.render(<p style={{ padding: 24 }}>Não foi possível abrir a aplicação. Atualize a página.</p>);
  });
