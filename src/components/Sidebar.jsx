import { NavLink } from 'react-router-dom';
import './Sidebar.css';

const Sidebar = () => {
  const menuItems = [
    { path: '/', label: 'Início', icon: '🏠' },
    { path: '/faturamento', label: 'Faturamento', icon: '💰' },
    { path: '/vendas', label: 'Vendas', icon: '📈' },
    { path: '/fiscal', label: 'Fiscal', icon: '📑' }
  ];

  return (
    <aside className="sidebar">
      <div className="logo-area">
        <h2>Bremen</h2>
        <span>Dashboard</span>
      </div>
      <nav className="nav-menu">
        {menuItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}
          >
            <span className="nav-icon">{item.icon}</span>
            <span className="nav-label">{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
};

export default Sidebar;