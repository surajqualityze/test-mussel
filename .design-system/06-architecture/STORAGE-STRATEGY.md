# Storage Strategy

> **Target architecture: deferred to Phase 1B** [C-31]. This document specifies the Supabase backend that Mussel Hub will use. None of it is installed, configured or required in the current phase (Phase 1A, frontend). Until then, the UI runs on the mock service layer described in [FRONTEND-DATA-STRATEGY](FRONTEND-DATA-STRATEGY.md), whose contracts mirror this design. In Phase 1A, media uses `public/placeholders/` and in-memory object URLs.

## Buckets (Supabase Storage)

| Bucket | Public? | Contents | Path convention | Read | Write |
|---|---|---|---|---|---|
| `site-media` | Public | Website imagery managed from admin (Phase 2 CMS), plan/facility images | `{gym_id}/site/{uuid}.{ext}` | Anyone | `settings.manage` |
| `exercise-media` | Public | Exercise images, thumbnails, self-hosted short videos | `{scope}/{exercise_id}/{uuid}.{ext}` (`scope` = `global` or gym id) | Anyone | `exercises.manage` |
| `avatars` | **Private** | Member and staff photos | `{gym_id}/{member_id}/{uuid}.webp` | Self, staff with `members.view` (signed URL, 1 h) | Self, `members.edit` |
| `expense-attachments` | Private | Bills, invoices | `{gym_id}/{yyyy}/{mm}/{uuid}.{ext}` | `expenses.manage` | `expenses.manage` |
| `progress-photos` (Phase 2) | **Private** | Member progress photos | `{gym_id}/{member_id}/{uuid}.webp` | Self only (+ trainer if shared), signed URL 10 min | Self only |

Static website photography that rarely changes (hero, facilities in v1) lives in the repo under `public/images/` and is served by `next/image`. It is the fastest path, version-controlled, and has no runtime dependency.

## Policies

Storage RLS on `storage.objects` uses the first path segments:

```sql
-- avatars: staff with members.view in that gym, or the member themself
using (
  bucket_id = 'avatars'
  and (
    public.has_perm(((storage.foldername(name))[1])::uuid, 'members.view')
    or ((storage.foldername(name))[2])::uuid = public.my_member_id(((storage.foldername(name))[1])::uuid)
  )
)
```
Progress photos: only `my_member_id` match (plus Phase 2 trainer share check). There is **no** staff/owner read path [FITNESS-PROGRESS].

## Upload rules

| Rule | Value |
|---|---|
| Allowed types | `image/jpeg`, `image/png`, `image/webp`, `image/heic` (converted), `application/pdf` (expense attachments only), `video/mp4` (exercise media only) |
| Max size | Images 10 MB in, stored ≤ 1 MB; PDFs 10 MB; videos 50 MB |
| Processing | Client-side resize to max 1600 px and WebP encode before upload (canvas), plus server validation of MIME and size via bucket config (`allowed_mime_types`, `file_size_limit`) |
| EXIF | Stripped client-side (GPS removal is a privacy requirement); re-encoding removes it |
| Names | Random UUID; the original filename is never used in paths |
| Upload method | Signed upload URLs created by a server action after a permission check; the client uploads directly to Storage (avoids Vercel's 4.5 MB body limit) |

## Delivery

- Public buckets: through `next/image` with a `remotePatterns` entry for the Supabase storage host, so images are resized, AVIF/WebP and cached.
- Private buckets: short-lived signed URLs generated server-side per request. Not passed through `next/image` optimisation (signed URLs would fragment the cache); private images are already resized at upload.
- Video: exercise videos prefer YouTube/Vimeo embeds (lite embed facade, loaded on click) to avoid bandwidth cost; self-hosted MP4 only for short loops (≤ 10 s, muted, `playsinline`, poster image).

## Lifecycle and deletion

- Replacing an avatar deletes the old object in the same server action.
- Member anonymisation [A-19] deletes avatars and progress photos.
- Orphan sweep: a monthly job lists objects whose DB reference is gone and deletes those older than 7 days.

## Backup

Database backups don't include Storage objects. The weekly off-site backup job also syncs buckets (rclone, S3-compatible endpoint) to the off-site store ([DEPLOYMENT](../08-engineering/DEPLOYMENT.md)). Progress photos are encrypted at rest by the off-site store with a separate key.
