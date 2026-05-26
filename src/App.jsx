import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Home from './pages/Home';
import Faturamento from './pages/Faturamento';
import Vendas from './pages/Vendas';
import Fiscal from './pages/Fiscal';
import './App.css';

function App() {
  return (
    <BrowserRouter>
      <div className="app-layout">
        <Sidebar />
        <main className="main-content">
          <div className="page-content">
            <header className="topbar">
              <span>Dashboard Bremen</span>
              <span>Bem-vindo! 👋</span>
            </header>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/faturamento" element={<Faturamento />} />
              <Route path="/vendas" element={<Vendas />} />
              <Route path="/fiscal" element={<Fiscal />} />
            </Routes>
          </div>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;