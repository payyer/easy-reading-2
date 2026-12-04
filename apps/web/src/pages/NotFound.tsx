import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Mascot } from '../components';
export default function NotFound() {
  useEffect(() => {
    document.title = 'Page not found | EasyReading';
  }, []);
  return (
    <div className="state">
      <Mascot mood="confused" />
      <p className="eyebrow">404 / A WRONG TURN</p>
      <h1>This page wandered off.</h1>
      <p>There are still plenty of stories to explore.</p>
      <Link className="button" to="/books">
        Back to the bookshelf
      </Link>
    </div>
  );
}
