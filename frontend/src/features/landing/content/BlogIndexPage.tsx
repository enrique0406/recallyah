import { useNavigate } from 'react-router-dom';
import { Back, FileText } from '@/shared/ui/icons';
import { BLOG_POSTS } from './blogPosts';

export default function BlogIndexPage() {
  const navigate = useNavigate();

  return (
    <div className="screen">
      <div className="nrme-bar">
        <button className="nrme-iconbtn" onClick={() => navigate('/')} aria-label="Volver al inicio">
          <Back />
        </button>
      </div>
      <header className="screen-header" style={{ paddingTop: 0 }}>
        <div className="screen-title">
          <FileText size={20} style={{ verticalAlign: '-3px', marginRight: 8 }} />
          Blog de Recallyah
        </div>
      </header>

      <div className="legal">
        <p>
          Notas cortas sobre hábitos, rutinas y constancia — sin relleno, pensadas para aplicarse el
          mismo día.
        </p>

        <ul>
          {BLOG_POSTS.map((post) => (
            <li key={post.slug} style={{ marginBottom: '1.25rem' }}>
              <button
                onClick={() => navigate(`/blog/${post.slug}`)}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  textAlign: 'left',
                  cursor: 'pointer',
                  font: 'inherit',
                  color: 'inherit',
                }}
              >
                <strong style={{ textDecoration: 'underline' }}>{post.title}</strong>
              </button>
              <div className="legal-meta">{post.date}</div>
              <p>{post.summary}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
