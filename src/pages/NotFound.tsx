import { useEffect } from 'react';
import { Link } from 'react-router';
import { EmptyState } from '../components/ui';
import { setTitle } from '../lib/format';

export default function NotFound({ title = 'الصفحة دي مش موجودة' }: { title?: string }) {
  useEffect(() => setTitle('مش موجودة'), []);
  return (
    <div className="container page">
      <EmptyState
        icon="search"
        title={title}
        text="ممكن يكون اللينك اتغير أو المنتج اتشال."
        action={
          <Link to="/" className="btn btn-dark">
            ارجع للرئيسية
          </Link>
        }
      />
    </div>
  );
}
