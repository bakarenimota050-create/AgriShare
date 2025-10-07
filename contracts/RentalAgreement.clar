(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-EQUIPMENT-ID u101)
(define-constant ERR-INVALID-RENTER u102)
(define-constant ERR-INVALID-DURATION u103)
(define-constant ERR-INVALID-PRICE u104)
(define-constant ERR-INVALID-START-TIME u105)
(define-constant ERR-RENTAL-ALREADY-EXISTS u106)
(define-constant ERR-RENTAL-NOT-FOUND u107)
(define-constant ERR-INVALID-STATUS u108)
(define-constant ERR-INVALID-DEPOSIT u109)
(define-constant ERR-INVALID-EXTENSION u110)
(define-constant ERR-INVALID-CONDITION u111)
(define-constant ERR-RENTAL-ACTIVE u112)
(define-constant ERR-RENTAL_COMPLETED u113)
(define-constant ERR-RENTAL_CANCELLED u114)
(define-constant ERR-INSUFFICIENT-DEPOSIT u115)
(define-constant ERR-INVALID-PENALTY u116)
(define-constant ERR-INVALID-LOCATION u117)
(define-constant ERR-INVALID-INSURANCE u118)
(define-constant ERR-INVALID-TERMS u119)
(define-constant ERR-MAX-RENTALS-EXCEEDED u120)
(define-constant ERR-INVALID-UPDATE u121)

(define-data-var next-rental-id uint u0)
(define-data-var max-rentals uint u10000)
(define-data-var platform-fee uint u500)
(define-data-var escrow-contract (optional principal) none)
(define-data-var registry-contract (optional principal) none)
(define-data-var booking-contract (optional principal) none)
(define-data-var dispute-contract (optional principal) none)
(define-data-var reputation-contract (optional principal) none)

(define-map rentals
  uint
  {
    equipment-id: uint,
    owner: principal,
    renter: principal,
    duration: uint,
    price: uint,
    deposit: uint,
    start-time: uint,
    end-time: uint,
    status: (string-ascii 20),
    penalty-rate: uint,
    location: (string-utf8 100),
    insurance: bool,
    terms-hash: (buff 32),
    extension-count: uint
  }
)

(define-map rentals-by-equipment
  uint
  uint
)

(define-map rental-updates
  uint
  {
    update-duration: uint,
    update-price: uint,
    update-timestamp: uint,
    updater: principal
  }
)

(define-read-only (get-rental (id uint))
  (map-get? rentals id)
)

(define-read-only (get-rental-updates (id uint))
  (map-get? rental-updates id)
)

(define-read-only (get-rental-by-equipment (equipment-id uint))
  (map-get? rentals-by-equipment equipment-id)
)

(define-private (validate-equipment-id (id uint))
  (if (> id u0)
      (ok true)
      (err ERR-INVALID-EQUIPMENT-ID))
)

(define-private (validate-renter (r principal))
  (if (not (is-eq r tx-sender))
      (ok true)
      (err ERR-INVALID-RENTER))
)

(define-private (validate-duration (d uint))
  (if (and (> d u0) (<= d u365))
      (ok true)
      (err ERR-INVALID-DURATION))
)

(define-private (validate-price (p uint))
  (if (> p u0)
      (ok true)
      (err ERR-INVALID-PRICE))
)

(define-private (validate-start-time (t uint))
  (if (>= t block-height)
      (ok true)
      (err ERR-INVALID-START-TIME))
)

(define-private (validate-deposit (dep uint))
  (if (>= dep u0)
      (ok true)
      (err ERR-INVALID-DEPOSIT))
)

(define-private (validate-penalty-rate (rate uint))
  (if (<= rate u100)
      (ok true)
      (err ERR-INVALID-PENALTY))
)

(define-private (validate-location (loc (string-utf8 100)))
  (if (and (> (len loc) u0) (<= (len loc) u100))
      (ok true)
      (err ERR-INVALID-LOCATION))
)

(define-private (validate-terms-hash (hash (buff 32)))
  (if (is-eq (len hash) u32)
      (ok true)
      (err ERR-INVALID-TERMS))
)

(define-private (validate-status (status (string-ascii 20)))
  (if (or (is-eq status "pending") (is-eq status "active") (is-eq status "completed") (is-eq status "cancelled") (is-eq status "disputed"))
      (ok true)
      (err ERR-INVALID-STATUS))
)

(define-private (validate-extension (ext uint))
  (if (<= ext u180)
      (ok true)
      (err ERR-INVALID-EXTENSION))
)

(define-public (set-escrow-contract (contract principal))
  (begin
    (asserts! (is-eq tx-sender contract-caller) (err ERR-NOT-AUTHORIZED))
    (var-set escrow-contract (some contract))
    (ok true)
  )
)

(define-public (set-registry-contract (contract principal))
  (begin
    (asserts! (is-eq tx-sender contract-caller) (err ERR-NOT-AUTHORIZED))
    (var-set registry-contract (some contract))
    (ok true)
  )
)

(define-public (set-booking-contract (contract principal))
  (begin
    (asserts! (is-eq tx-sender contract-caller) (err ERR-NOT-AUTHORIZED))
    (var-set booking-contract (some contract))
    (ok true)
  )
)

(define-public (set-dispute-contract (contract principal))
  (begin
    (asserts! (is-eq tx-sender contract-caller) (err ERR-NOT-AUTHORIZED))
    (var-set dispute-contract (some contract))
    (ok true)
  )
)

(define-public (set-reputation-contract (contract principal))
  (begin
    (asserts! (is-eq tx-sender contract-caller) (err ERR-NOT-AUTHORIZED))
    (var-set reputation-contract (some contract))
    (ok true)
  )
)

(define-public (set-platform-fee (new-fee uint))
  (begin
    (asserts! (is-eq tx-sender contract-caller) (err ERR-NOT-AUTHORIZED))
    (var-set platform-fee new-fee)
    (ok true)
  )
)

(define-public (create-rental
  (equipment-id uint)
  (renter principal)
  (duration uint)
  (price uint)
  (deposit uint)
  (start-time uint)
  (penalty-rate uint)
  (location (string-utf8 100))
  (insurance bool)
  (terms-hash (buff 32))
)
  (let (
        (next-id (var-get next-rental-id))
        (current-max (var-get max-rentals))
        (escrow (unwrap! (var-get escrow-contract) (err ERR-NOT-AUTHORIZED)))
        (registry (unwrap! (var-get registry-contract) (err ERR-NOT-AUTHORIZED)))
      )
    (asserts! (< next-id current-max) (err ERR-MAX-RENTALS-EXCEEDED))
    (try! (validate-equipment-id equipment-id))
    (try! (validate-renter renter))
    (try! (validate-duration duration))
    (try! (validate-price price))
    (try! (validate-deposit deposit))
    (try! (validate-start-time start-time))
    (try! (validate-penalty-rate penalty-rate))
    (try! (validate-location location))
    (try! (validate-terms-hash terms-hash))
    (asserts! (is-none (map-get? rentals-by-equipment equipment-id)) (err ERR-RENTAL-ALREADY-EXISTS))
    (try! (as-contract (contract-call? registry verify-equipment equipment-id tx-sender)))
    (try! (stx-transfer? deposit tx-sender escrow))
    (map-set rentals next-id
      {
        equipment-id: equipment-id,
        owner: tx-sender,
        renter: renter,
        duration: duration,
        price: price,
        deposit: deposit,
        start-time: start-time,
        end-time: (+ start-time duration),
        status: "pending",
        penalty-rate: penalty-rate,
        location: location,
        insurance: insurance,
        terms-hash: terms-hash,
        extension-count: u0
      }
    )
    (map-set rentals-by-equipment equipment-id next-id)
    (var-set next-rental-id (+ next-id u1))
    (print { event: "rental-created", id: next-id })
    (ok next-id)
  )
)

(define-public (activate-rental (rental-id uint))
  (let ((rental (map-get? rentals rental-id)))
    (match rental
      r
        (begin
          (asserts! (is-eq (get owner r) tx-sender) (err ERR-NOT-AUTHORIZED))
          (asserts! (is-eq (get status r) "pending") (err ERR-INVALID-STATUS))
          (map-set rentals rental-id (merge r { status: "active" }))
          (print { event: "rental-activated", id: rental-id })
          (ok true)
        )
      (err ERR-RENTAL-NOT-FOUND)
    )
  )
)

(define-public (complete-rental (rental-id uint))
  (let ((rental (map-get? rentals rental-id))
        (escrow (unwrap! (var-get escrow-contract) (err ERR-NOT-AUTHORIZED))))
    (match rental
      r
        (begin
          (asserts! (or (is-eq (get owner r) tx-sender) (is-eq (get renter r) tx-sender)) (err ERR-NOT-AUTHORIZED))
          (asserts! (is-eq (get status r) "active") (err ERR-INVALID-STATUS))
          (asserts! (>= block-height (get end-time r)) (err ERR-RENTAL_ACTIVE))
          (try! (as-contract (contract-call? escrow release rental-id)))
          (map-set rentals rental-id (merge r { status: "completed" }))
          (map-delete rentals-by-equipment (get equipment-id r))
          (print { event: "rental-completed", id: rental-id })
          (ok true)
        )
      (err ERR-RENTAL-NOT-FOUND)
    )
  )
)

(define-public (cancel-rental (rental-id uint))
  (let ((rental (map-get? rentals rental-id))
        (escrow (unwrap! (var-get escrow-contract) (err ERR-NOT-AUTHORIZED))))
    (match rental
      r
        (begin
          (asserts! (or (is-eq (get owner r) tx-sender) (is-eq (get renter r) tx-sender)) (err ERR-NOT-AUTHORIZED))
          (asserts! (or (is-eq (get status r) "pending") (is-eq (get status r) "active")) (err ERR-INVALID-STATUS))
          (try! (as-contract (contract-call? escrow refund rental-id)))
          (map-set rentals rental-id (merge r { status: "cancelled" }))
          (map-delete rentals-by-equipment (get equipment-id r))
          (print { event: "rental-cancelled", id: rental-id })
          (ok true)
        )
      (err ERR-RENTAL-NOT-FOUND)
    )
  )
)

(define-public (extend-rental (rental-id uint) (extension-duration uint))
  (let ((rental (map-get? rentals rental-id)))
    (match rental
      r
        (begin
          (asserts! (is-eq (get renter r) tx-sender) (err ERR-NOT-AUTHORIZED))
          (asserts! (is-eq (get status r) "active") (err ERR-INVALID-STATUS))
          (try! (validate-extension extension-duration))
          (let ((new-end (+ (get end-time r) extension-duration))
                (new-extension-count (+ (get extension-count r) u1)))
            (asserts! (<= new-extension-count u3) (err ERR-INVALID_EXTENSION))
            (map-set rentals rental-id (merge r { end-time: new-end, extension-count: new-extension-count }))
            (print { event: "rental-extended", id: rental-id, new-end: new-end })
            (ok true)
          )
        )
      (err ERR-RENTAL-NOT-FOUND)
    )
  )
)

(define-public (update-rental (rental-id uint) (new-duration uint) (new-price uint))
  (let ((rental (map-get? rentals rental-id)))
    (match rental
      r
        (begin
          (asserts! (is-eq (get owner r) tx-sender) (err ERR-NOT-AUTHORIZED))
          (asserts! (is-eq (get status r) "pending") (err ERR-INVALID-STATUS))
          (try! (validate-duration new-duration))
          (try! (validate-price new-price))
          (let ((new-end (+ (get start-time r) new-duration)))
            (map-set rentals rental-id (merge r { duration: new-duration, price: new-price, end-time: new-end }))
            (map-set rental-updates rental-id
              {
                update-duration: new-duration,
                update-price: new-price,
                update-timestamp: block-height,
                updater: tx-sender
              }
            )
            (print { event: "rental-updated", id: rental-id })
            (ok true)
          )
        )
      (err ERR-RENTAL-NOT-FOUND)
    )
  )
)

(define-public (initiate-dispute (rental-id uint) (reason (string-utf8 200)))
  (let ((rental (map-get? rentals rental-id))
        (dispute (unwrap! (var-get dispute-contract) (err ERR-NOT-AUTHORIZED))))
    (match rental
      r
        (begin
          (asserts! (or (is-eq (get owner r) tx-sender) (is-eq (get renter r) tx-sender)) (err ERR-NOT-AUTHORIZED))
          (asserts! (is-eq (get status r) "active") (err ERR-INVALID-STATUS))
          (map-set rentals rental-id (merge r { status: "disputed" }))
          (try! (as-contract (contract-call? dispute raise-dispute rental-id reason)))
          (print { event: "dispute-initiated", id: rental-id })
          (ok true)
        )
      (err ERR-RENTAL-NOT-FOUND)
    )
  )
)

(define-public (get-rental-count)
  (ok (var-get next-rental-id))
)

(define-public (check-rental-existence (equipment-id uint))
  (ok (is-some (map-get? rentals-by-equipment equipment-id)))
)