import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, extractErrorMessage } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Alert, Button, Card, Input, Select } from '../components/ui.jsx';
import { VerificationBadges } from '../components/VerificationBadges.jsx';

export function ListItemPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [city, setCity] = useState(user?.city || 'Mumbai');
  const [area, setArea] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [replacementValue, setReplacementValue] = useState('8000');
  const [rentalPrice, setRentalPrice] = useState('500');
  const [securityDeposit, setSecurityDeposit] = useState('2000');
  const [images, setImages] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/categories').then((r) => {
      const list = r.data.data.categories || [];
      setCategories(list);
      if (list[0]) setCategoryId(list[0]._id);
    });
  }, []);

  if (!user) {
    return (
      <div className="container-app py-14 flex justify-center">
        <Card className="p-7 max-w-md text-center space-y-4">
          <h1 className="text-2xl font-bold">List an item on RentUp</h1>
          <p className="text-sm text-ink-muted">Sign in or create a free account to publish listings.</p>
          <Link to="/login"><Button>Sign in</Button></Link>
        </Card>
      </div>
    );
  }

  const verifiedBoth = user.isPhoneVerified && user.isEmailVerified;
  const overCap = Number(replacementValue) > 15000;

  async function handleUpload(e) {
    const files = e.target.files;
    if (!files?.length) return;
    setUploading(true);
    try {
      const fd = new FormData();
      for (const f of files) fd.append('images', f);
      const { data } = await api.post('/listings/upload-images', fd);
      setImages((prev) => [...prev, ...(data.data.urls || [])]);
      toast('Images uploaded!');
    } catch (err) {
      toast(extractErrorMessage(err), 'error');
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    if (!verifiedBoth) {
      setError('Verify both your Phone and Email before publishing.');
      return;
    }
    if (overCap) {
      setError('Replacement value cannot exceed ₹15,000.');
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.post('/listings', {
        title,
        description,
        categoryId,
        subcategory,
        city,
        area,
        pickupAddress,
        images,
        replacementValue: Number(replacementValue),
        rentalPrice: Number(rentalPrice),
        securityDeposit: Number(securityDeposit),
      });
      toast('Listing published!');
      navigate(`/listings/${data.data.listing._id}`);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-app py-10 max-w-3xl space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">List an item</h1>
        <p className="text-sm text-ink-muted">Simple verification — Phone + Email only. No Aadhaar or PAN required.</p>
        <VerificationBadges isPhoneVerified={user.isPhoneVerified} isEmailVerified={user.isEmailVerified} />
      </div>

      {!verifiedBoth ? (
        <Alert variant="warning" title="Verification needed before publishing">
          Please complete your Phone &amp; Email OTP verification on the{' '}
          <Link to="/verify" className="font-semibold underline">Verify page</Link>.
        </Alert>
      ) : null}

      {error ? <Alert variant="danger">{error}</Alert> : null}

      <Card className="p-6">
        <form onSubmit={onSubmit} className="space-y-4">
          <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Ivory Embroidered Sherwani (Size L)" required />
          <div className="space-y-1.5">
            <label className="block text-sm font-medium">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              className="w-full rounded-xl border border-line-strong bg-surface p-3 text-sm focus:border-brand focus:outline-none"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} options={categories.map((c) => ({ label: c.name, value: c._id }))} />
            <Input label="Subcategory" value={subcategory} onChange={(e) => setSubcategory(e.target.value)} placeholder="e.g. Sherwanis" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Replacement value (₹)" type="number" min={1} value={replacementValue} onChange={(e) => setReplacementValue(e.target.value)} error={overCap ? 'Max ₹15,000' : ''} required />
            <Input label="Rental price / day (₹)" type="number" min={1} value={rentalPrice} onChange={(e) => setRentalPrice(e.target.value)} required />
            <Input label="Security deposit (₹)" type="number" min={1} value={securityDeposit} onChange={(e) => setSecurityDeposit(e.target.value)} required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="City" value={city} onChange={(e) => setCity(e.target.value)} options={['Mumbai', 'Pune', 'Bengaluru'].map((c) => ({ label: c, value: c }))} />
            <Input label="Locality (public)" value={area} onChange={(e) => setArea(e.target.value)} placeholder="e.g. Bandra West" required />
          </div>
          <Input label="Exact pickup address (hidden until confirmed booking)" value={pickupAddress} onChange={(e) => setPickupAddress(e.target.value)} required />

          <div className="space-y-2">
            <label className="block text-sm font-medium">Images (Cloudinary or local dev upload)</label>
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handleUpload} className="text-sm" />
            {uploading ? <p className="text-xs text-ink-muted">Uploading...</p> : null}
            {images.length > 0 ? (
              <div className="flex gap-2 flex-wrap">
                {images.map((u) => (
                  <img key={u} src={u} alt="uploaded" className="h-16 w-16 rounded-lg object-cover border border-line" />
                ))}
              </div>
            ) : null}
          </div>

          <Button type="submit" size="lg" disabled={busy || !verifiedBoth || overCap}>
            {busy ? 'Publishing...' : 'Publish Listing'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
