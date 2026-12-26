import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { api } from '../services/api.js';
import { Alert, Badge, Card, Loader } from '../components/ui.jsx';
import { CategoryIcon } from '../components/CategoryIcon.jsx';

export function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/categories')
      .then((r) => setCategories(r.data.data.categories || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container-app py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Marketplace categories</h1>
        <p className="text-sm text-ink-muted">
          Dynamic categories managed by admins. Maximum item replacement value: ₹15,000.
        </p>
      </div>
      {loading ? (
        <Loader />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {categories.map((c) => (
            <Card key={c._id} className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                  <CategoryIcon name={c.icon} className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-bold">{c.name}</h2>
                  <p className="text-xs text-ink-muted">{c.description}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {(c.subcategories || []).map((s) => (
                  <Badge key={s}>{s}</Badge>
                ))}
              </div>
              {c.restrictionNote ? (
                <Alert variant="warning">{c.restrictionNote}</Alert>
              ) : null}
              <Link
                to={`/explore?category=${encodeURIComponent(c.slug)}`}
                className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"
              >
                Browse {c.name} <ArrowRight className="h-4 w-4" />
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
