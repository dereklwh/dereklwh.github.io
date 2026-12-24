import { Link, useNavigate } from 'react-router-dom';
import { switchView } from '../lib/switchView.js';

export default function ViewSwitchLink({ to, children, ...props }) {
  const navigate = useNavigate();

  const handleClick = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // let new tabs open as usual
    e.preventDefault();
    switchView(navigate, to);
  };

  return (
    <Link to={to} onClick={handleClick} data-view-switch {...props}>
      {children}
    </Link>
  );
}
