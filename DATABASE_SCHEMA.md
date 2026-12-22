# DATABASE_SCHEMA.md

Normalized relational database design for **PostgreSQL + Prisma ORM**.  
All monetary values are stored as **integer paise** (`BIGINT` / `INT`, `INR`) to eliminate floating-point rounding errors (e.g., ₹15,000 = `1500000` paise).  
All timestamps are `TIMESTAMPTZ` (UTC). UUID primary keys (`uuid`) are used across domain tables.

---

## 1. Entity Relationship Overview

```mermaid
erDiagram
    users ||--o| user_profiles : has
    users ||--o| owner_verifications : submits
    users ||--o{ addresses : owns
    users ||--o{ payout_accounts : configures
    users ||--o{ listings : lists
    categories ||--o{ subcategories : contains
    categories ||--o{ listings : classifies
    listings ||--o{ listing_images : has
    listings ||--o{ listing_attributes : has
    listings ||--o{ listing_availability : tracks
    listings ||--o{ listing_promotions : boosted_by
    users ||--o{ bookings : rents
    listings ||--o{ bookings : booked_in
    bookings ||--o{ booking_events : logs
    bookings ||--o{ payments : paid_by
    bookings ||--o| security_deposits : holds
    bookings ||--o| handover_return_records : documents
    bookings ||--o{ disputes : raises
    bookings ||--o{ reviews : reviewed_by
    payments ||--o{ refunds : refunded_by
    bookings ||--o| commissions : incurs
    bookings ||--o| owner_payouts : settles
    users ||--o{ conversations : participates
    conversations ||--o{ messages : contains
    messages ||--o{ message_reports : flagged_by
    advertisers ||--o{ ad_campaigns : runs
    ad_campaigns ||--o{ ad_events : tracks
```

---

## 2. Core Enums

- **`UserRole`:** `USER` (can act as both renter and owner), `SUPPORT_MODERATOR`, `ADMIN`
- **`AccountStatus`:** `ACTIVE`, `RESTRICTED`, `SUSPENDED`, `DELETED`
- **`VerificationStatus`:** `UNVERIFIED`, `PENDING`, `VERIFIED`, `REJECTED`, `SUSPENDED`
- **`IdDocumentType`:** `PAN`, `PASSPORT`, `DRIVING_LICENCE`, `VOTER_ID`, `AADHAAR_MASKED_DIGILOCKER`
- **`ListingStatus`:** `DRAFT`, `PENDING_APPROVAL`, `APPROVED`, `REJECTED`, `PAUSED`, `REMOVED`
- **`ItemCondition`:** `NEW_LIKE`, `EXCELLENT`, `GOOD`, `FAIR`
- **`RentalDurationUnit`:** `DAY`, `WEEKEND`, `WEEK`
- **`BookingStatus`:** `REQUESTED`, `ACCEPTED`, `REJECTED`, `PAYMENT_PENDING`, `CONFIRMED`, `READY_FOR_HANDOVER`, `ACTIVE`, `RETURN_PENDING`, `INSPECTION_PENDING`, `COMPLETED`, `CANCELLED`, `DISPUTED`
- **`PaymentType`:** `BOOKING_CHECKOUT`, `LISTING_BOOST`, `AD_CAMPAIGN`
- **`PaymentStatus`:** `INITIATED`, `PENDING`, `CAPTURED`, `FAILED`, `CANCELLED`, `PARTIALLY_REFUNDED`, `REFUNDED`
- **`DepositStatus`:** `PENDING`, `HELD`, `INSPECTION_PENDING`, `CLAIM_OPEN`, `REFUND_INITIATED`, `PARTIALLY_REFUNDED`, `REFUNDED`, `RELEASED_TO_OWNER`
- **`RefundStatus`:** `REQUESTED`, `INITIATED`, `PROCESSING`, `SUCCEEDED`, `FAILED`, `CANCELLED`
- **`PayoutStatus`:** `PENDING_INSPECTION`, `ELIGIBLE`, `ON_HOLD_DISPUTE`, `INITIATED`, `PROCESSING`, `PAID`, `FAILED`
- **`LedgerEntryType`:** `DEBIT`, `CREDIT`
- **`LedgerBucket`:** `RENTAL_GROSS`, `SECURITY_DEPOSIT`, `PLATFORM_COMMISSION`, `OWNER_PAYOUT`, `CANCELLATION_FEE`, `REFUND_RENTAL`, `REFUND_DEPOSIT`, `BOOST_REVENUE`, `AD_REVENUE`, `ADJUSTMENT`
- **`ModerationAction`:** `ALLOW`, `FLAG_FOR_REVIEW`, `BLOCK_AND_LOG`
- **`DisputeStatus`:** `OPEN`, `UNDER_REVIEW`, `AWAITING_EVIDENCE`, `RESOLVED_FULL_REFUND`, `RESOLVED_PARTIAL_DEDUCTION`, `RESOLVED_NO_DEDUCTION`, `CLOSED`
- **`PromotionType`:** `FEATURED_LISTING`, `HOMEPAGE`, `CATEGORY_BOOST`, `CITY_BOOST`
- **`CampaignStatus`:** `DRAFT`, `PENDING_APPROVAL`, `ACTIVE`, `PAUSED`, `REJECTED`, `COMPLETED`

---

## 3. Tables & Key Constraints

### Identity, Profiles & Verification
1. **`users`** — `id`, `phone_e164` (`UNIQUE`), `email` (`UNIQUE`, nullable), `email_verified_at`, `role` (`UserRole`), `status` (`AccountStatus`), `terms_accepted_at`, `owner_policy_accepted_at`, `is_owner_enabled`, `last_login_at`, `created_at`, `updated_at`, `deleted_at`.
2. **`user_profiles`** — `user_id` (`PK/FK`), `full_name`, `display_name`, `bio`, `avatar_url`, `city`, `preferred_language`, `rating_as_owner`, `rating_as_renter`, `review_count_owner`, `review_count_renter`, `updated_at`.
3. **`otp_verifications`** — `id`, `phone_e164`, `purpose` (`LOGIN`, `REGISTER`, `PAYOUT_CHANGE`), `code_hash`, `attempts`, `max_attempts`, `expires_at`, `consumed_at`, `ip_hash`, `created_at`. Index: `(phone_e164, created_at)`.
4. **`refresh_tokens`** — `id`, `user_id` (`FK`), `token_hash` (`UNIQUE`), `device_info`, `expires_at`, `revoked_at`, `created_at`.
5. **`addresses`** — `id`, `user_id` (`FK`), `label`, `city` (Mumbai/Pune/Bengaluru/dynamic), `locality_area` (publicly safe), `address_line_1` (private), `address_line_2` (private), `pincode` (private until confirmed booking), `lat_approx`, `lng_approx`, `is_default`, `is_pickup_location`, `created_at`, `updated_at`, `deleted_at`.
6. **`owner_verifications`** — `id`, `user_id` (`UNIQUE FK`), `status` (`VerificationStatus`), `id_document_type` (`IdDocumentType`), `masked_id_ref`, `provider_name`, `provider_ref`, `private_doc_key`, `address_verified_at`, `reviewed_by` (`FK users`), `rejection_reason`, `submitted_at`, `verified_at`, `updated_at`.
7. **`payout_accounts`** — `id`, `user_id` (`FK`), `account_type` (`UPI`, `BANK_ACCOUNT`), `masked_identifier` (e.g. `****1234` or masked VPA), `beneficiary_name`, `provider_fund_account_ref`, `verification_status` (`VerificationStatus`), `is_primary`, `created_at`, `updated_at`.

### Categories & Listings
8. **`categories`** — `id`, `slug` (`UNIQUE`), `name`, `description`, `icon_name`, `commission_rate_bps` (basis points, e.g. `1500` = 15.00%), `deposit_min_bps` (configurable), `deposit_recommended_bps` (configurable), `deposit_max_bps` (configurable), `attribute_schema_json` (dynamic category-specific form definition), `restricted_keywords_json`, `sort_order`, `is_active`, `created_at`, `updated_at`.
9. **`subcategories`** — `id`, `category_id` (`FK`), `slug`, `name`, `is_active`, `is_restricted`, `restriction_reason`, `sort_order`, `created_at`, `updated_at`. `UNIQUE(category_id, slug)`.
10. **`listings`** — `id`, `owner_id` (`FK users`), `category_id` (`FK`), `subcategory_id` (`FK`), `address_id` (`FK addresses`), `city`, `locality_area`, `title`, `slug` (`UNIQUE`), `description`, `condition` (`ItemCondition`), `included_accessories_json`, `replacement_value_paise` (`BIGINT`), `daily_rate_paise` (`BIGINT`), `weekend_rate_paise` (nullable), `weekly_rate_paise` (nullable), `min_rental_days`, `max_rental_days`, `security_deposit_paise` (`BIGINT`), `status` (`ListingStatus`), `rejection_reason`, `moderated_by` (`FK users`), `moderated_at`, `views_count`, `clicks_count`, `avg_rating`, `review_count`, `created_at`, `updated_at`, `deleted_at`.
    - **DB `CHECK` constraints (raw SQL migration):**
      - `CHECK (replacement_value_paise > 0 AND replacement_value_paise <= 1500000)` *(Hard ₹15,000 cap — no override)*
      - `CHECK (security_deposit_paise > 0 AND security_deposit_paise <= replacement_value_paise)` *(Mandatory non-zero deposit)*
      - `CHECK (daily_rate_paise > 0)`
      - `CHECK (min_rental_days >= 1 AND max_rental_days >= min_rental_days)`
    - **Indexes:** `(status, city, category_id)`, `(owner_id, status)`, `(daily_rate_paise)`, full-text GIN index on `(title, description)`.
11. **`listing_images`** — `id`, `listing_id` (`FK`), `storage_key`, `url`, `alt_text`, `sort_order`, `is_primary`, `created_at`.
12. **`listing_attributes`** — `id`, `listing_id` (`FK`), `attribute_key`, `attribute_value`, `UNIQUE(listing_id, attribute_key)`.
13. **`listing_availability`** — `id`, `listing_id` (`FK`), `date_range` (`DATERANGE` in PostgreSQL migration) / `start_date`, `end_date`, `block_type` (`OWNER_BLOCK`, `BOOKING_HOLD`, `BOOKING_CONFIRMED`), `booking_id` (`FK`, nullable), `created_at`.
    - **Raw SQL Exclusion Constraint:** Prevent overlapping `BOOKING_CONFIRMED` date ranges for the same `listing_id`.
14. **`saved_listings`** — `user_id` (`FK`), `listing_id` (`FK`), `created_at`, `PK(user_id, listing_id)`.

### Bookings, Handover & Disputes
15. **`bookings`** — `id`, `booking_code` (`UNIQUE`), `listing_id` (`FK`), `renter_id` (`FK users`), `owner_id` (`FK users`), `start_date`, `end_date`, `rental_days`, `status` (`BookingStatus`), `rental_amount_paise`, `security_deposit_paise`, `total_payable_paise` (`rental + deposit`, zero renter fee), `commission_rate_bps_snapshot` (locked at confirmation), `commission_amount_paise`, `owner_net_earnings_paise`, `cancellation_policy_snapshot_json`, `cancelled_by` (`FK users`, nullable), `cancelled_at`, `cancellation_reason`, `cancellation_fee_paise`, `confirmed_at`, `handover_at`, `returned_at` (server UTC), `inspection_deadline_at` (`returned_at + 12h`), `completed_at`, `created_at`, `updated_at`.
    - **DB `CHECK`:** `security_deposit_paise > 0`, `end_date >= start_date`, `total_payable_paise = rental_amount_paise + security_deposit_paise`.
16. **`booking_events`** — `id`, `booking_id` (`FK`), `actor_id` (`FK users`, nullable for system), `from_status`, `to_status`, `note`, `metadata_json`, `created_at`. Append-only.
17. **`handover_return_records`** — `id`, `booking_id` (`FK`), `event_type` (`HANDOVER`, `RETURN`), `owner_confirmed_at`, `renter_confirmed_at`, `accessories_checklist_json`, `condition_notes`, `photo_keys_json` (private S3 keys), `recorded_by` (`FK users`), `created_at`, `updated_at`. `UNIQUE(booking_id, event_type)`.
18. **`disputes`** — `id`, `booking_id` (`FK`), `raised_by` (`FK users`), `against_user_id` (`FK users`), `type` (`DAMAGE_CLAIM`, `ITEM_MISMATCH`, `NO_SHOW`, `LATE_RETURN`, `OTHER`), `status` (`DisputeStatus`), `claimed_amount_paise`, `approved_deduction_paise`, `description`, `evidence_keys_json`, `assigned_staff_id` (`FK users`), `resolution_notes`, `resolved_at`, `created_at`, `updated_at`.

### Financial, Deposits, Commissions & Ledger
19. **`payments`** — `id`, `idempotency_key` (`UNIQUE`), `payment_type` (`PaymentType`), `booking_id` (`FK`, nullable), `promotion_id` (`FK`, nullable), `campaign_id` (`FK`, nullable), `payer_id` (`FK users`), `provider` (`SANDBOX_MOCK`, `RAZORPAY`, `CASHFREE`), `provider_order_id`, `provider_payment_id`, `method` (`UPI_INTENT`, `UPI_COLLECT`, `UPI_QR`, `SANDBOX`), `amount_paise`, `currency` (`INR`), `status` (`PaymentStatus`), `failure_reason`, `verified_at`, `created_at`, `updated_at`.
20. **`payment_webhook_events`** — `id`, `provider`, `provider_event_id`, `event_type`, `signature_valid`, `payload_json`, `processed_at`, `processing_error`, `created_at`. `UNIQUE(provider, provider_event_id)`.
21. **`security_deposits`** — `id`, `booking_id` (`UNIQUE FK`), `payment_id` (`FK`), `amount_paise`, `refunded_paise`, `deducted_paise`, `status` (`DepositStatus`), `auto_refund_due_at`, `refund_initiated_at`, `settled_at`, `updated_at`.
22. **`refunds`** — `id`, `idempotency_key` (`UNIQUE`), `payment_id` (`FK`), `booking_id` (`FK`, nullable), `refund_target` (`RENTAL_FEE`, `SECURITY_DEPOSIT`, `CANCELLATION_ADJUSTMENT`), `amount_paise`, `reason`, `status` (`RefundStatus`), `provider_refund_id`, `initiated_by` (`FK users`, nullable), `processed_at`, `created_at`, `updated_at`.
23. **`commissions`** — `id`, `booking_id` (`UNIQUE FK`), `category_id` (`FK`), `commission_rate_bps`, `rental_amount_paise`, `commission_amount_paise`, `locked_at`. *(Never includes security deposit.)*
24. **`owner_payouts`** — `id`, `idempotency_key` (`UNIQUE`), `booking_id` (`UNIQUE FK`), `owner_id` (`FK users`), `payout_account_id` (`FK`), `gross_rental_paise`, `commission_paise`, `net_amount_paise`, `status` (`PayoutStatus`), `target_initiation_at`, `initiated_at`, `paid_at`, `provider_payout_ref`, `failure_reason`, `created_at`, `updated_at`.
25. **`financial_ledger`** — **Immutable append-only table.** `id`, `entry_group_id` (UUID tying debit/credit legs), `entry_type` (`DEBIT`/`CREDIT`), `bucket` (`LedgerBucket`), `amount_paise`, `currency` (`INR`), `booking_id` (`FK`, nullable), `payment_id` (`FK`, nullable), `refund_id` (`FK`, nullable), `payout_id` (`FK`, nullable), `user_id` (`FK`, nullable), `description`, `metadata_json`, `created_at`. *(No `UPDATE` or `DELETE` permitted in app layer.)*

### Messaging, Moderation & Reviews
26. **`conversations`** — `id`, `listing_id` (`FK`), `booking_id` (`FK`, nullable), `renter_id` (`FK users`), `owner_id` (`FK users`), `last_message_at`, `is_blocked`, `created_at`. `UNIQUE(listing_id, renter_id, owner_id)`.
27. **`messages`** — `id`, `conversation_id` (`FK`), `sender_id` (`FK users`), `body`, `attachment_key` (nullable), `moderation_action` (`ModerationAction`), `risk_score`, `flagged_reasons_json`, `is_redacted`, `read_at`, `created_at`.
28. **`message_reports`** — `id`, `message_id` (`FK`), `reporter_id` (`FK users`), `reason`, `status` (`OPEN`, `REVIEWED`, `ACTION_TAKEN`, `DISMISSED`), `reviewed_by` (`FK users`), `resolution_note`, `created_at`, `reviewed_at`.
29. **`user_blocks`** — `blocker_id` (`FK users`), `blocked_id` (`FK users`), `reason`, `created_at`, `PK(blocker_id, blocked_id)`.
30. **`reviews`** — `id`, `booking_id` (`FK`), `reviewer_id` (`FK users`), `reviewee_id` (`FK users`), `listing_id` (`FK`, nullable), `role_context` (`RENTER_TO_OWNER`, `OWNER_TO_RENTER`), `rating` (`1..5`), `comment`, `is_hidden`, `created_at`. `UNIQUE(booking_id, reviewer_id)`.

### Boosts, Advertising, Notifications & Governance
31. **`promotion_packages`** — `id`, `name`, `promotion_type` (`PromotionType`), `duration_days` (`3`, `7`, `15`), `price_paise`, `placement`, `eligibility_rules_json`, `is_active`, `created_at`, `updated_at`.
32. **`listing_promotions`** — `id`, `listing_id` (`FK`), `owner_id` (`FK users`), `package_id` (`FK promotion_packages`), `city`, `category_id` (`FK`, nullable), `starts_at`, `ends_at`, `status` (`PENDING_PAYMENT`, `ACTIVE`, `EXPIRED`, `CANCELLED`), `impressions_count`, `views_count`, `clicks_count`, `booking_requests_count`, `created_at`, `updated_at`.
33. **`promotion_payments`** — `id`, `promotion_id` (`UNIQUE FK`), `payment_id` (`UNIQUE FK`), `amount_paise`, `created_at`.
34. **`advertisers`** — `id`, `company_name`, `contact_name`, `contact_email`, `gstin` (optional), `status` (`PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED`), `approved_by` (`FK users`), `created_at`, `updated_at`.
35. **`ad_placements`** — `id`, `slot_key` (`UNIQUE`), `name`, `surface` (`WEB`, `MOBILE`), `is_eligible_page`, `is_active`, `provider` (`DIRECT`, `ADSENSE`, `ADMOB`). *(Never configured for checkout, payment, chat, dispute, or booking confirmation pages.)*
36. **`ad_campaigns`** — `id`, `advertiser_id` (`FK`), `placement_id` (`FK`), `title`, `creative_url`, `target_url`, `city_targeting_json`, `starts_at`, `ends_at`, `budget_paise`, `status` (`CampaignStatus`), `impressions_count`, `clicks_count`, `reviewed_by` (`FK users`), `created_at`, `updated_at`.
37. **`ad_events`** — `id`, `campaign_id` (`FK`), `event_type` (`IMPRESSION`, `CLICK`), `city`, `session_hash`, `created_at`.
38. **`notifications`** — `id`, `user_id` (`FK`), `channel` (`IN_APP`, `EMAIL`, `PUSH_FCM`), `title`, `body`, `data_json`, `read_at`, `sent_at`, `created_at`.
39. **`platform_settings`** — `key` (`PK`), `value_json`, `description`, `updated_by` (`FK users`), `updated_at`. *(Stores cancellation policy tiers, inspection window hours = 12, boost configs, brand settings, deposit defaults.)*
40. **`admin_audit_logs`** — **Append-only.** `id`, `actor_id` (`FK users`), `actor_role`, `action`, `entity_type`, `entity_id`, `before_json`, `after_json`, `ip_hash`, `user_agent`, `created_at`.

---

## 4. Soft Deletion & Retention Policy

- Soft delete (`deleted_at`): `users`, `addresses`, `listings`.
- Immutable / append-only (never deleted or overwritten): `financial_ledger`, `booking_events`, `admin_audit_logs`, `payment_webhook_events`.
- Hard delete allowed only for expired/unconsumed `otp_verifications` and expired `refresh_tokens` via retention cleanup jobs.
