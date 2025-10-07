import { describe, it, expect, beforeEach } from "vitest";
import { uintCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_EQUIPMENT_ID = 101;
const ERR_INVALID_RENTER = 102;
const ERR_INVALID_DURATION = 103;
const ERR_INVALID_PRICE = 104;
const ERR_INVALID_START_TIME = 105;
const ERR_RENTAL_ALREADY_EXISTS = 106;
const ERR_RENTAL_NOT_FOUND = 107;
const ERR_INVALID_STATUS = 108;
const ERR_INVALID_DEPOSIT = 109;
const ERR_INVALID_EXTENSION = 110;
const ERR_RENTAL_ACTIVE = 112;
const ERR_MAX_RENTALS_EXCEEDED = 120;
const ERR_INVALID_UPDATE = 121;

interface Rental {
  equipmentId: number;
  owner: string;
  renter: string;
  duration: number;
  price: number;
  deposit: number;
  startTime: number;
  endTime: number;
  status: string;
  penaltyRate: number;
  location: string;
  insurance: boolean;
  termsHash: Buffer;
  extensionCount: number;
}

interface RentalUpdate {
  updateDuration: number;
  updatePrice: number;
  updateTimestamp: number;
  updater: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class RentalAgreementMock {
  state: {
    nextRentalId: number;
    maxRentals: number;
    platformFee: number;
    escrowContract: string | null;
    registryContract: string | null;
    bookingContract: string | null;
    disputeContract: string | null;
    reputationContract: string | null;
    rentals: Map<number, Rental>;
    rentalUpdates: Map<number, RentalUpdate>;
    rentalsByEquipment: Map<number, number>;
  } = {
    nextRentalId: 0,
    maxRentals: 10000,
    platformFee: 500,
    escrowContract: null,
    registryContract: null,
    bookingContract: null,
    disputeContract: null,
    reputationContract: null,
    rentals: new Map(),
    rentalUpdates: new Map(),
    rentalsByEquipment: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1OWNER";
  stxTransfers: Array<{ amount: number; from: string; to: string | null }> = [];
  contractCalls: Array<{ contract: string; method: string; args: any[] }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextRentalId: 0,
      maxRentals: 10000,
      platformFee: 500,
      escrowContract: null,
      registryContract: null,
      bookingContract: null,
      disputeContract: null,
      reputationContract: null,
      rentals: new Map(),
      rentalUpdates: new Map(),
      rentalsByEquipment: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1OWNER";
    this.stxTransfers = [];
    this.contractCalls = [];
  }

  setEscrowContract(contract: string): Result<boolean> {
    this.state.escrowContract = contract;
    return { ok: true, value: true };
  }

  setRegistryContract(contract: string): Result<boolean> {
    this.state.registryContract = contract;
    return { ok: true, value: true };
  }

  createRental(
    equipmentId: number,
    renter: string,
    duration: number,
    price: number,
    deposit: number,
    startTime: number,
    penaltyRate: number,
    location: string,
    insurance: boolean,
    termsHash: Buffer
  ): Result<number> {
    if (this.state.nextRentalId >= this.state.maxRentals) return { ok: false, value: ERR_MAX_RENTALS_EXCEEDED };
    if (equipmentId <= 0) return { ok: false, value: ERR_INVALID_EQUIPMENT_ID };
    if (renter === this.caller) return { ok: false, value: ERR_INVALID_RENTER };
    if (duration <= 0 || duration > 365) return { ok: false, value: ERR_INVALID_DURATION };
    if (price <= 0) return { ok: false, value: ERR_INVALID_PRICE };
    if (deposit < 0) return { ok: false, value: ERR_INVALID_DEPOSIT };
    if (startTime < this.blockHeight) return { ok: false, value: ERR_INVALID_START_TIME };
    if (penaltyRate > 100) return { ok: false, value: ERR_INVALID_PENALTY };
    if (!location || location.length > 100) return { ok: false, value: ERR_INVALID_LOCATION };
    if (termsHash.length !== 32) return { ok: false, value: ERR_INVALID_TERMS };
    if (this.state.rentalsByEquipment.has(equipmentId)) return { ok: false, value: ERR_RENTAL_ALREADY_EXISTS };
    if (!this.state.registryContract) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (!this.state.escrowContract) return { ok: false, value: ERR_NOT_AUTHORIZED };

    this.contractCalls.push({ contract: this.state.registryContract, method: "verify-equipment", args: [equipmentId, this.caller] });
    this.stxTransfers.push({ amount: deposit, from: this.caller, to: this.state.escrowContract });

    const id = this.state.nextRentalId;
    const rental: Rental = {
      equipmentId,
      owner: this.caller,
      renter,
      duration,
      price,
      deposit,
      startTime,
      endTime: startTime + duration,
      status: "pending",
      penaltyRate,
      location,
      insurance,
      termsHash,
      extensionCount: 0,
    };
    this.state.rentals.set(id, rental);
    this.state.rentalsByEquipment.set(equipmentId, id);
    this.state.nextRentalId++;
    return { ok: true, value: id };
  }

  activateRental(id: number): Result<boolean> {
    const rental = this.state.rentals.get(id);
    if (!rental) return { ok: false, value: ERR_RENTAL_NOT_FOUND };
    if (rental.owner !== this.caller) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (rental.status !== "pending") return { ok: false, value: ERR_INVALID_STATUS };
    this.state.rentals.set(id, { ...rental, status: "active" });
    return { ok: true, value: true };
  }

  completeRental(id: number): Result<boolean> {
    const rental = this.state.rentals.get(id);
    if (!rental) return { ok: false, value: ERR_RENTAL_NOT_FOUND };
    if (rental.owner !== this.caller && rental.renter !== this.caller) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (rental.status !== "active") return { ok: false, value: ERR_INVALID_STATUS };
    if (this.blockHeight < rental.endTime) return { ok: false, value: ERR_RENTAL_ACTIVE };
    if (!this.state.escrowContract) return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.contractCalls.push({ contract: this.state.escrowContract, method: "release", args: [id] });
    this.state.rentals.set(id, { ...rental, status: "completed" });
    this.state.rentalsByEquipment.delete(rental.equipmentId);
    return { ok: true, value: true };
  }

  cancelRental(id: number): Result<boolean> {
    const rental = this.state.rentals.get(id);
    if (!rental) return { ok: false, value: ERR_RENTAL_NOT_FOUND };
    if (rental.owner !== this.caller && rental.renter !== this.caller) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (rental.status !== "pending" && rental.status !== "active") return { ok: false, value: ERR_INVALID_STATUS };
    if (!this.state.escrowContract) return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.contractCalls.push({ contract: this.state.escrowContract, method: "refund", args: [id] });
    this.state.rentals.set(id, { ...rental, status: "cancelled" });
    this.state.rentalsByEquipment.delete(rental.equipmentId);
    return { ok: true, value: true };
  }

  extendRental(id: number, extensionDuration: number): Result<boolean> {
    const rental = this.state.rentals.get(id);
    if (!rental) return { ok: false, value: ERR_RENTAL_NOT_FOUND };
    if (rental.renter !== this.caller) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (rental.status !== "active") return { ok: false, value: ERR_INVALID_STATUS };
    if (extensionDuration > 180) return { ok: false, value: ERR_INVALID_EXTENSION };
    const newExtensionCount = rental.extensionCount + 1;
    if (newExtensionCount > 3) return { ok: false, value: ERR_INVALID_EXTENSION };
    const newEnd = rental.endTime + extensionDuration;
    this.state.rentals.set(id, { ...rental, endTime: newEnd, extensionCount: newExtensionCount });
    return { ok: true, value: true };
  }

  updateRental(id: number, newDuration: number, newPrice: number): Result<boolean> {
    const rental = this.state.rentals.get(id);
    if (!rental) return { ok: false, value: ERR_RENTAL_NOT_FOUND };
    if (rental.owner !== this.caller) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (rental.status !== "pending") return { ok: false, value: ERR_INVALID_STATUS };
    if (newDuration <= 0 || newDuration > 365) return { ok: false, value: ERR_INVALID_DURATION };
    if (newPrice <= 0) return { ok: false, value: ERR_INVALID_PRICE };
    const newEnd = rental.startTime + newDuration;
    this.state.rentals.set(id, { ...rental, duration: newDuration, price: newPrice, endTime: newEnd });
    this.state.rentalUpdates.set(id, {
      updateDuration: newDuration,
      updatePrice: newPrice,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
    });
    return { ok: true, value: true };
  }

  getRentalCount(): Result<number> {
    return { ok: true, value: this.state.nextRentalId };
  }

  checkRentalExistence(equipmentId: number): Result<boolean> {
    return { ok: true, value: this.state.rentalsByEquipment.has(equipmentId) };
  }
}

describe("RentalAgreement", () => {
  let contract: RentalAgreementMock;

  beforeEach(() => {
    contract = new RentalAgreementMock();
    contract.reset();
  });

  it("creates a rental successfully", () => {
    contract.setEscrowContract("STESCROW");
    contract.setRegistryContract("STREGISTRY");
    const termsHash = Buffer.alloc(32);
    const result = contract.createRental(1, "STRENTER", 30, 100, 50, 10, 5, "FarmA", true, termsHash);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    expect(contract.stxTransfers).toEqual([{ amount: 50, from: "ST1OWNER", to: "STESCROW" }]);
    expect(contract.contractCalls).toEqual([{ contract: "STREGISTRY", method: "verify-equipment", args: [1, "ST1OWNER"] }]);
  });

  it("rejects duplicate rental for equipment", () => {
    contract.setEscrowContract("STESCROW");
    contract.setRegistryContract("STREGISTRY");
    const termsHash = Buffer.alloc(32);
    contract.createRental(1, "STRENTER", 30, 100, 50, 10, 5, "FarmA", true, termsHash);
    const result = contract.createRental(1, "STRENTER2", 60, 200, 100, 20, 10, "FarmB", false, termsHash);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_RENTAL_ALREADY_EXISTS);
  });

  it("activates a rental successfully", () => {
    contract.setEscrowContract("STESCROW");
    contract.setRegistryContract("STREGISTRY");
    const termsHash = Buffer.alloc(32);
    contract.createRental(1, "STRENTER", 30, 100, 50, 10, 5, "FarmA", true, termsHash);
    const result = contract.activateRental(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
  });

  it("completes a rental successfully", () => {
    contract.setEscrowContract("STESCROW");
    contract.setRegistryContract("STREGISTRY");
    const termsHash = Buffer.alloc(32);
    contract.createRental(1, "STRENTER", 30, 100, 50, 10, 5, "FarmA", true, termsHash);
    contract.activateRental(0);
    contract.blockHeight = 50;
    const result = contract.completeRental(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.contractCalls).toHaveLength(2);
  });

  it("cancels a rental successfully", () => {
    contract.setEscrowContract("STESCROW");
    contract.setRegistryContract("STREGISTRY");
    const termsHash = Buffer.alloc(32);
    contract.createRental(1, "STRENTER", 30, 100, 50, 10, 5, "FarmA", true, termsHash);
    const result = contract.cancelRental(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
  });

  it("extends a rental successfully", () => {
    contract.setEscrowContract("STESCROW");
    contract.setRegistryContract("STREGISTRY");
    const termsHash = Buffer.alloc(32);
    contract.createRental(1, "STRENTER", 30, 100, 50, 10, 5, "FarmA", true, termsHash);
    contract.activateRental(0);
    contract.caller = "STRENTER";
    const result = contract.extendRental(0, 15);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
  });

  it("updates a rental successfully", () => {
    contract.setEscrowContract("STESCROW");
    contract.setRegistryContract("STREGISTRY");
    const termsHash = Buffer.alloc(32);
    contract.createRental(1, "STRENTER", 30, 100, 50, 10, 5, "FarmA", true, termsHash);
    const result = contract.updateRental(0, 45, 150);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
  });

  it("rejects invalid duration", () => {
    contract.setEscrowContract("STESCROW");
    contract.setRegistryContract("STREGISTRY");
    const termsHash = Buffer.alloc(32);
    const result = contract.createRental(1, "STRENTER", 0, 100, 50, 10, 5, "FarmA", true, termsHash);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_DURATION);
  });

  it("rejects max rentals exceeded", () => {
    contract.setEscrowContract("STESCROW");
    contract.setRegistryContract("STREGISTRY");
    contract.state.maxRentals = 0;
    const termsHash = Buffer.alloc(32);
    const result = contract.createRental(1, "STRENTER", 30, 100, 50, 10, 5, "FarmA", true, termsHash);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_RENTALS_EXCEEDED);
  });

  it("returns correct rental count", () => {
    contract.setEscrowContract("STESCROW");
    contract.setRegistryContract("STREGISTRY");
    const termsHash = Buffer.alloc(32);
    contract.createRental(1, "STRENTER", 30, 100, 50, 10, 5, "FarmA", true, termsHash);
    contract.createRental(2, "STRENTER2", 60, 200, 100, 20, 10, "FarmB", false, termsHash);
    const result = contract.getRentalCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("checks rental existence correctly", () => {
    contract.setEscrowContract("STESCROW");
    contract.setRegistryContract("STREGISTRY");
    const termsHash = Buffer.alloc(32);
    contract.createRental(1, "STRENTER", 30, 100, 50, 10, 5, "FarmA", true, termsHash);
    const result = contract.checkRentalExistence(1);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const result2 = contract.checkRentalExistence(99);
    expect(result2.ok).toBe(true);
    expect(result2.value).toBe(false);
  });

  it("parses rental parameters with Clarity types", () => {
    const equipmentId = uintCV(1);
    const duration = uintCV(30);
    const price = uintCV(100);
    expect(equipmentId.value).toEqual(BigInt(1));
    expect(duration.value).toEqual(BigInt(30));
    expect(price.value).toEqual(BigInt(100));
  });
});