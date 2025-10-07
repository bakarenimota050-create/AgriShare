# 🌾 AgriShare: Blockchain-Based Farm Equipment Sharing Marketplace

## ✨ Overview

AgriShare is a decentralized marketplace for farmers to rent and share farm equipment, built on the Stacks blockchain using Clarity smart contracts. It solves the problem of high equipment costs and underutilization by enabling peer-to-peer rentals with transparent pricing, secure payments, and immutable records.

## 🎯 Problem Solved

- **High Costs**: Farm equipment like tractors and harvesters is expensive, making it unaffordable for small-scale farmers.
- **Underutilization**: Equipment often sits idle, especially during off-seasons.
- **Trust Issues**: Traditional rental systems lack transparency and dispute resolution mechanisms.

AgriShare allows farmers to list equipment for rent, set availability and pricing, and manage rentals securely on-chain, ensuring trust and efficiency.

## ✨ Features

- 🛠 **List Equipment**: Farmers can list equipment with details like type, condition, and rental price.
- 💸 **Secure Payments**: Renters pay via STX tokens, held in escrow until rental completion.
- 📅 **Booking System**: Schedule rentals with availability checks to prevent conflicts.
- 🔍 **Verification**: Verify equipment ownership and condition via on-chain records.
- ⚖️ **Dispute Resolution**: Escrow and reputation systems ensure fair transactions.
- 📊 **Reputation System**: Rate renters and owners to build trust.
- 🔐 **Immutable Records**: All transactions and agreements are stored on the blockchain.
- 🌐 **Decentralized Access**: No intermediaries, reducing costs and increasing access.

## 🚀 How It Works

### For Equipment Owners
1. Register equipment using `EquipmentRegistry` with details (e.g., tractor model, condition, rental price).
2. Set availability via `BookingManager`.
3. Approve rental requests through `RentalAgreement`.
4. Receive STX payments from `Escrow` upon successful rental completion.
5. Rate renters via `ReputationSystem`.

### For Renters
1. Browse available equipment and check details via `EquipmentRegistry`.
2. Book equipment using `BookingManager` for specific dates.
3. Sign a rental contract via `RentalAgreement` and deposit STX into `Escrow`.
4. Use equipment and confirm completion to release funds.
5. Rate owners via `ReputationSystem`.

### For Disputes
- Either party can raise a dispute via `DisputeResolution`.
- Evidence (e.g., condition reports) is reviewed, and escrow funds are released or refunded based on predefined rules.

## 🛠 Tech Stack
- **Blockchain**: Stacks (for Bitcoin-secured transactions)
- **Smart Contracts**: Clarity (secure, predictable, and decidable language)
- **Frontend**: React (for user interface, not included in this README)
- **Token**: STX (for payments and escrow)

## 🔐 Security Features
- **Clarity’s Predictability**: Ensures no unexpected behavior in smart contracts.
- **Escrow Protection**: Prevents fund loss during disputes.
- **Immutable Records**: All transactions are transparent and tamper-proof.
- **Reputation System**: Discourages bad actors through ratings.

## 🚧 Future Enhancements
- Integrate oracles for real-world equipment condition checks.
- Add multi-signature dispute resolution for complex cases.
- Support NFT-based equipment ownership for unique asset tracking.

## 🏁 Getting Started
1. Deploy the Clarity smart contracts on the Stacks blockchain.
2. Set up a React frontend to interact with the contracts.
3. Test with STX testnet tokens for payments and escrow.
4. Use the Stacks CLI to deploy and test contracts locally.