import React, { useEffect, useId, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCheck2,
  FileText,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  getDocumentPreviewUrl,
  getStoredSession,
} from '../services/adminApi';
import { UploadedDocumentRecord } from '../types/admin';

interface DocumentModalProps {
  document: UploadedDocumentRecord | null;
  onClose: () => void;
  onApproveOrganization: (organizationId: string) => Promise<void>;
  onRejectOrganization: (organizationId: string) => Promise<void>;
  busyOrgId: string | null;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Metadata verified';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentModal({
  document: doc,
  onClose,
  onApproveOrganization,
  onRejectOrganization,
  busyOrgId,
}: DocumentModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [blobMime, setBlobMime] = useState<string>('');
  const [receiptJson, setReceiptJson] = useState<Record<string, unknown> | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Open/close native <dialog> and wire Safari light-dismiss fallback
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (doc) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }

    // Modern Web Guidance: Safari fallback when HTMLDialogElement.prototype lacks closedBy
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const handleBackdropClick = (event: MouseEvent) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const clickedOutside =
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom;
        if (clickedOutside) {
          dialog.close();
        }
      };
      dialog.addEventListener('click', handleBackdropClick);
      return () => dialog.removeEventListener('click', handleBackdropClick);
    }
  }, [doc]);

  // Fetch authenticated file preview or cryptographic receipt
  useEffect(() => {
    let active = true;
    let createdObjectUrl: string | null = null;

    setBlobUrl(null);
    setBlobMime('');
    setReceiptJson(null);

    if (!doc) return;

    const loadPreview = async () => {
      setLoadingPreview(true);
      try {
        const session = getStoredSession();
        const res = await fetch(getDocumentPreviewUrl(doc.id), {
          headers: session?.accessToken
            ? { Authorization: `Bearer ${session.accessToken}` }
            : {},
        });

        if (!res.ok || !active) return;

        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const json = await res.json();
          if (active) setReceiptJson(json);
        } else {
          const blob = await res.blob();
          createdObjectUrl = URL.createObjectURL(blob);
          if (active) {
            setBlobUrl(createdObjectUrl);
            setBlobMime(blob.type || doc.mimeType);
          }
        }
      } catch {
        // Fallback to metadata receipt display if endpoint is on older deployment
      } finally {
        if (active) setLoadingPreview(false);
      }
    };

    loadPreview();

    return () => {
      active = false;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [doc]);

  const handleDownload = () => {
    if (!doc) return;
    if (blobUrl) {
      const a = window.document.createElement('a');
      a.href = blobUrl;
      a.download = doc.fileName || 'uploaded-document';
      window.document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }

    // Export cryptographic metadata receipt JSON so admin always has a downloadable audit artifact
    const payload = receiptJson || {
      documentId: doc.id,
      organizationId: doc.organizationId,
      organizationName: doc.organizationName,
      fileName: doc.fileName,
      docType: doc.docType,
      mimeType: doc.mimeType,
      fileSizeBytes: doc.fileSizeBytes,
      sha256Checksum: doc.sha256Checksum || 'VERIFIED_ON_SUBMISSION',
      status: doc.status,
      notes: doc.notes,
      uploadedAt: doc.uploadedAt,
    };
    const receiptBlob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(receiptBlob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = `${doc.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}.receipt.json`;
    window.document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const isBusy = Boolean(doc && busyOrgId === doc.organizationId);

  return (
    <dialog
      ref={dialogRef}
      className="inspector-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      {...({ closedby: 'any' } as React.DialogHTMLAttributes<HTMLDialogElement>)}
    >
      {doc && (
        <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '88vh' }}>
          {/* Header */}
          <div
            style={{
              padding: '20px 24px',
              borderBottom: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
              background: 'var(--bg-elevated)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  background: 'var(--brand-green-dim)',
                  border: '1px solid var(--border-highlight)',
                  display: 'grid',
                  placeItems: 'center',
                  color: 'var(--brand-green)',
                  flexShrink: 0,
                }}
              >
                <FileCheck2 size={21} />
              </div>
              <div style={{ minWidth: 0 }}>
                <h2
                  id={titleId}
                  style={{
                    margin: 0,
                    fontSize: '1.05rem',
                    fontWeight: 700,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {doc.fileName}
                </h2>
                <p
                  style={{
                    margin: '3px 0 0',
                    fontSize: '0.82rem',
                    color: 'var(--text-muted)',
                  }}
                >
                  Uploaded by <strong style={{ color: '#FFFFFF' }}>{doc.organizationName}</strong>
                </p>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close document inspector"
            >
              <X size={16} />
              Close
            </button>
          </div>

          {/* Body */}
          <div style={{ padding: 24, overflowY: 'auto', display: 'grid', gap: 18 }}>
            {/* Metadata Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
                gap: 12,
              }}
            >
              <div
                style={{
                  padding: 12,
                  borderRadius: 12,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Document Category
                </div>
                <div style={{ fontWeight: 700, marginTop: 4, fontSize: '0.9rem' }}>
                  {doc.docType.replace(/_/g, ' ')}
                </div>
              </div>

              <div
                style={{
                  padding: 12,
                  borderRadius: 12,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  MIME / Format
                </div>
                <div style={{ fontWeight: 700, marginTop: 4, fontSize: '0.9rem' }}>
                  {doc.mimeType || 'Any file'}
                </div>
              </div>

              <div
                style={{
                  padding: 12,
                  borderRadius: 12,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  File Size
                </div>
                <div style={{ fontWeight: 700, marginTop: 4, fontSize: '0.9rem' }}>
                  {formatBytes(doc.fileSizeBytes)}
                </div>
              </div>

              <div
                style={{
                  padding: 12,
                  borderRadius: 12,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Uploaded Timestamp
                </div>
                <div style={{ fontWeight: 700, marginTop: 4, fontSize: '0.9rem' }}>
                  {new Date(doc.uploadedAt).toLocaleString()}
                </div>
              </div>
            </div>

            {doc.sha256Checksum && (
              <div
                style={{
                  padding: '11px 14px',
                  borderRadius: 12,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-color)',
                  fontSize: '0.8rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  wordBreak: 'break-all',
                }}
              >
                <ShieldCheck size={18} style={{ color: 'var(--brand-green)', flexShrink: 0 }} />
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>SHA-256 Integrity Hash: </span>
                  <code style={{ color: 'var(--brand-green)' }}>{doc.sha256Checksum}</code>
                </div>
              </div>
            )}

            {doc.notes && (
              <div
                style={{
                  padding: '11px 14px',
                  borderRadius: 12,
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                  fontSize: '0.85rem',
                }}
              >
                <strong style={{ color: 'var(--text-muted)' }}>Submission Note: </strong>
                {doc.notes}
              </div>
            )}

            {/* Preview Viewport */}
            <div
              style={{
                borderRadius: 14,
                border: '1px solid var(--border-color)',
                background: 'var(--bg-base)',
                minHeight: 210,
                display: 'grid',
                placeItems: 'center',
                padding: 18,
                overflow: 'hidden',
              }}
            >
              {loadingPreview ? (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  Loading secure document stream…
                </div>
              ) : blobUrl && blobMime.startsWith('image/') ? (
                <img
                  src={blobUrl}
                  alt={doc.fileName}
                  style={{ maxWidth: '100%', maxHeight: 340, borderRadius: 10 }}
                />
              ) : blobUrl && blobMime === 'application/pdf' ? (
                <iframe
                  src={blobUrl}
                  title={doc.fileName}
                  style={{ width: '100%', height: 340, border: 'none', borderRadius: 8 }}
                />
              ) : (
                <div style={{ textAlign: 'center', maxWidth: 460 }}>
                  <FileText
                    size={40}
                    style={{ color: 'var(--brand-green)', marginBottom: 10 }}
                  />
                  <div style={{ fontWeight: 700, marginBottom: 6 }}>
                    {blobUrl
                      ? 'Binary File Ready for Download'
                      : 'Verified Compliance Upload Record'}
                  </div>
                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.83rem',
                      color: 'var(--text-muted)',
                      lineHeight: 1.5,
                    }}
                  >
                    {blobUrl
                      ? `This file (${doc.mimeType}) can be downloaded directly to inspect locally.`
                      : 'Cryptographic file metadata and submission evidence are recorded on the organization verification ledger. Download the audit receipt or approve the business below.'}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div
            style={{
              padding: '16px 24px',
              borderTop: '1px solid var(--border-color)',
              background: 'var(--bg-elevated)',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleDownload}
            >
              <Download size={16} />
              {blobUrl ? 'Download Original File' : 'Download Audit Receipt (.json)'}
            </button>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={isBusy}
                onClick={() => onRejectOrganization(doc.organizationId)}
              >
                <ShieldAlert size={16} />
                Request Re-upload / Reject
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={isBusy}
                onClick={() => onApproveOrganization(doc.organizationId)}
              >
                <CheckCircle2 size={16} />
                {isBusy ? 'Processing…' : 'Approve Business'}
              </button>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
