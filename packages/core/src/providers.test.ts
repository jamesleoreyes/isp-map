import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanProviderName, providerName, slugify } from "./providers.ts";

test("legal suffixes come off a reported name", () => {
  assert.equal(cleanProviderName("Viasat Inc"), "Viasat");
  assert.equal(
    cleanProviderName("Windstream North Carolina, LLC"),
    "Windstream North Carolina",
  );
  assert.equal(
    cleanProviderName("Hargray Telephone Co, Inc."),
    "Hargray Telephone",
  );
  assert.equal(
    cleanProviderName("Fusion Cloud Services, Inc."),
    "Fusion Cloud Services",
  );
  assert.equal(
    cleanProviderName("WHIDBEY TELEPHONE COMP"),
    "Whidbey Telephone",
  );
});

test("an abbreviation keeps its period when a legal suffix comes off", () => {
  assert.equal(cleanProviderName("Natural G.C. INC"), "Natural G.C.");
  assert.equal(
    cleanProviderName("CUMBY TELEPHONE COOP., INC."),
    "Cumby Telephone Coop.",
  );
});

test("a name in capitals is tidied, keeping short acronyms", () => {
  assert.equal(
    cleanProviderName("UNITED STATES CELLULAR CORPORATION"),
    "United States Cellular",
  );
  assert.equal(cleanProviderName("FOCUS BROADBAND"), "Focus Broadband");
  assert.equal(cleanProviderName("WORLD CONNECTION PR"), "World Connection PR");
  assert.equal(cleanProviderName("TIDEWATER O.P.E.N."), "Tidewater O.P.E.N.");
  assert.equal(cleanProviderName("TRI-CO CONNECTIONS"), "Tri-Co Connections");
  assert.equal(cleanProviderName("HTC"), "HTC");
  assert.equal(cleanProviderName("AT&T"), "AT&T");
});

test("a word that joins the others goes lower case, unless it comes first", () => {
  assert.equal(cleanProviderName("CITY OF VALPARAISO"), "City of Valparaiso");
  assert.equal(
    cleanProviderName("THE STONEHAM COOPERATIVE TELEPHONE CORPORATION"),
    "The Stoneham Cooperative Telephone",
  );
});

test("one word in capitals is the brand's own spelling", () => {
  assert.equal(cleanProviderName("GVTC"), "GVTC");
  assert.equal(cleanProviderName("COSOTNET"), "COSOTNET");
});

test("a name spelled out a letter at a time is joined up", () => {
  assert.equal(cleanProviderName("W A T C H TV"), "Watch TV");
  // One letter on its own is a word.
  assert.equal(cleanProviderName("C Spire Wireless"), "C Spire Wireless");
});

test("a legal form run into the words before it comes off, and they come apart", () => {
  assert.equal(
    cleanProviderName("ArmstrongUtilitiesInc"),
    "Armstrong Utilities",
  );
  assert.equal(cleanProviderName("GoNetspeed"), "GoNetspeed");
  assert.equal(cleanProviderName("MetroCo"), "MetroCo");
});

test("a holding company's last word comes off with its legal form", () => {
  assert.equal(
    cleanProviderName("Point Broadband Fiber Holding LLC"),
    "Point Broadband Fiber",
  );
  assert.equal(cleanProviderName("Lumos Holdings, Inc."), "Lumos");
  assert.equal(cleanProviderName("EV Holdings 1 LLC"), "EV Holdings 1");
});

test("a name that is all suffix stays as reported", () => {
  assert.equal(cleanProviderName("Company"), "Company");
});

test("a curated name wins over the reported one", () => {
  assert.equal(
    providerName(131413, "Windstream North Carolina, LLC"),
    "Kinetic by Windstream",
  );
  assert.equal(providerName(1, "Cox Communications"), "Cox Communications");
});

test("a curated name sets apart providers whose tidied names would match", () => {
  assert.notEqual(
    slugify(providerName(131400, "Unwired Ltd")),
    slugify(providerName(460087, "unWired Broadband")),
  );
  assert.equal(slugify(cleanProviderName("Unwired Ltd")), "unwired");
});

test("slugs are lower case with single hyphens", () => {
  assert.equal(slugify("AT&T"), "at-t");
  assert.equal(slugify("  Kinetic by Windstream "), "kinetic-by-windstream");
  assert.equal(slugify("T-Mobile"), "t-mobile");
});
