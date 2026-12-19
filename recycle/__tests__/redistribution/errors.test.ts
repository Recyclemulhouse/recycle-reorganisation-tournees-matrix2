import {
    RedistributionError,
    OsrmUnavailableError,
    VroomNoSolutionError,
    VroomUnavailableError,
    NoVehicleAvailableError,
    PeIrrealisableError,
    FaisabiliteError,
    handleRedistributionError,
    getStatusCode,
} from "../../lib/redistribution/errors";

// ─── Classes d'erreurs ────────────────────────────────────────────────────────

describe("classes d'erreurs", () => {
    it("OsrmUnavailableError a le bon code et le bon nom", () => {
        const err = new OsrmUnavailableError();
        expect(err.code).toBe("OSRM_UNAVAILABLE");
        expect(err.name).toBe("OsrmUnavailableError");
        expect(err).toBeInstanceOf(RedistributionError);
    });

    it("VroomNoSolutionError a le bon code", () => {
        const err = new VroomNoSolutionError();
        expect(err.code).toBe("VROOM_NO_SOLUTION");
        expect(err).toBeInstanceOf(RedistributionError);
    });

    it("VroomUnavailableError a le bon code", () => {
        const err = new VroomUnavailableError();
        expect(err.code).toBe("VROOM_UNAVAILABLE");
    });

    it("NoVehicleAvailableError a le bon code", () => {
        const err = new NoVehicleAvailableError();
        expect(err.code).toBe("NO_VEHICLE_AVAILABLE");
    });

    it("PeIrrealisableError a le bon code", () => {
        const err = new PeIrrealisableError();
        expect(err.code).toBe("PE_IRREALISABLE");
    });

    it("FaisabiliteError accepte un détail optionnel", () => {
        const err = new FaisabiliteError("charge dépassée");
        expect(err.code).toBe("FAISABILITE_ERROR");
    });
});

// ─── getStatusCode ────────────────────────────────────────────────────────────

describe("getStatusCode", () => {
    it.each([
        [new NoVehicleAvailableError(), 422],
        [new VroomNoSolutionError(), 422],
        [new PeIrrealisableError(), 422],
        [new OsrmUnavailableError(), 503],
        [new VroomUnavailableError(), 503],
        [new FaisabiliteError(), 400],
        [new RedistributionError("X", "msg"), 400],
        [new Error("inattendu"), 500],
    ])("%s retourne %i", (error, expected) => {
        expect(getStatusCode(error)).toBe(expected);
    });
});

// ─── handleRedistributionError ────────────────────────────────────────────────

describe("handleRedistributionError", () => {
    it("retourne ok:false + code + message pour une erreur métier", () => {
        const res = handleRedistributionError(new OsrmUnavailableError());
        expect(res.ok).toBe(false);
        expect(res.code).toBe("OSRM_UNAVAILABLE");
        expect(typeof res.message).toBe("string");
    });

    it("retourne NETWORK_ERROR pour une TypeError fetch", () => {
        const res = handleRedistributionError(new TypeError("fetch failed"));
        expect(res.code).toBe("NETWORK_ERROR");
    });

    it("retourne UNKNOWN_ERROR pour une erreur non reconnue", () => {
        const res = handleRedistributionError(new Error("crash inattendu"));
        expect(res.code).toBe("UNKNOWN_ERROR");
    });

    it("retourne UNKNOWN_ERROR pour une valeur non-Error", () => {
        const res = handleRedistributionError("string jetée");
        expect(res.code).toBe("UNKNOWN_ERROR");
    });
});