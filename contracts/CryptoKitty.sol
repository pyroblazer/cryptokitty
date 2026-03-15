// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title CryptoKitty
 * @author Educational Implementation
 * @notice ERC721-based CryptoKitties implementation for educational purposes.
 *         Original CryptoKitties launched Nov 2017 (pre-ERC721 standard Jan 2018).
 *         We adopt ERC721 for clarity and interoperability.
 * @dev Implements: minting, gen-0 creation, and genetic breeding.
 *
 * ─────────────────────────────────────────────
 *  DNA / Genes Layout  (256-bit integer)
 * ─────────────────────────────────────────────
 *  Bits 0-3    : body color (16 variants)
 *  Bits 4-7    : eye color  (16 variants)
 *  Bits 8-11   : pattern    (16 variants)
 *  Bits 12-15  : mouth      (16 variants)
 *  Bits 16-19  : fur        (16 variants)
 *  Bits 20-23  : eye shape  (16 variants)
 *  Bits 24-27  : stripe     (16 variants)
 *  Bits 28-31  : spots      (16 variants)
 *  Bits 32-255 : reserved / future traits
 * ─────────────────────────────────────────────
 */
contract CryptoKitty is
    ERC721,
    ERC721Enumerable,
    ERC721URIStorage,
    Ownable,
    ReentrancyGuard,
    Pausable
{
    // ─────────────────────────────────────────────
    //  Types
    // ─────────────────────────────────────────────

    struct Kitty {
        uint256 genes;      // 256-bit DNA (see layout above)
        uint64  birthTime;  // unix timestamp
        uint32  mumId;      // matron token-id  (0 = gen-0)
        uint32  dadId;      // sire   token-id  (0 = gen-0)
        uint16  generation; // 0 = gen-0; child = max(mum,dad)+1
        bool    isGestating;// true while a breed cooldown is active
        uint64  cooldownEnd;// timestamp when breed cooldown ends
    }

    // ─────────────────────────────────────────────
    //  State
    // ─────────────────────────────────────────────

    /// @dev Aligns with ERC721 token IDs (starts at 1, incremented before mint)
    uint256 private _tokenIdCounter;

    /// @notice tokenId => Kitty struct
    mapping(uint256 => Kitty) public kitties;

    /// @notice Maximum gen-0 kitties the owner can create
    uint256 public constant GEN0_LIMIT = 10_000;

    /// @notice Current number of gen-0 kitties minted
    uint256 public gen0Count;

    /// @notice Breeding fee (sent to contract owner)
    uint256 public breedingFee = 0.01 ether;

    /// @notice Cooldown duration per generation tier (seconds)
    uint256[14] public cooldowns = [
        uint256(1 minutes),   // Gen 0
        2 minutes,            // Gen 1
        5 minutes,            // Gen 2
        10 minutes,           // Gen 3
        30 minutes,           // Gen 4
        1 hours,              // Gen 5
        2 hours,              // Gen 6
        4 hours,              // Gen 7
        8 hours,              // Gen 8
        16 hours,             // Gen 9
        1 days,               // Gen 10
        2 days,               // Gen 11
        4 days,               // Gen 12
        7 days                // Gen 13+
    ];

    // ─────────────────────────────────────────────
    //  Events
    // ─────────────────────────────────────────────

    event KittyBorn(
        uint256 indexed kittyId,
        address indexed owner,
        uint256 genes,
        uint256 mumId,
        uint256 dadId,
        uint16  generation
    );

    event BreedingInitiated(
        uint256 indexed mumId,
        uint256 indexed dadId,
        address indexed owner
    );

    event BreedingFeeUpdated(uint256 oldFee, uint256 newFee);

    // ─────────────────────────────────────────────
    //  Constructor
    // ─────────────────────────────────────────────

    constructor() ERC721("CryptoKitty", "CKT") Ownable(msg.sender) {}

    // ─────────────────────────────────────────────
    //  Unit 2 & 3: Minting a Kitty (Sections 1 & 2)
    // ─────────────────────────────────────────────

    /**
     * @dev Core internal mint. Creates kitty struct, advances counter,
     *      mints ERC721 token, then emits KittyBorn.
     *      Counter is incremented BEFORE minting so tokenId == kittyId.
     *
     * @param _genes    256-bit DNA
     * @param _mumId    matron token-id (0 for gen-0)
     * @param _dadId    sire   token-id (0 for gen-0)
     * @param _generation generation number
     * @param _owner    recipient address
     * @return kittyId  the newly minted token-id
     */
    function _createKitty(
        uint256 _genes,
        uint256 _mumId,
        uint256 _dadId,
        uint16  _generation,
        address _owner
    ) internal returns (uint256 kittyId) {
        // Unit 2: align token counter with kitty counter
        kittyId = ++_tokenIdCounter;

        kitties[kittyId] = Kitty({
            genes:       _genes,
            birthTime:   uint64(block.timestamp),
            mumId:       uint32(_mumId),
            dadId:       uint32(_dadId),
            generation:  _generation,
            isGestating: false,
            cooldownEnd: 0
        });

        // Unit 3: ERC721 safe mint
        _safeMint(_owner, kittyId);

        emit KittyBorn(kittyId, _owner, _genes, _mumId, _dadId, _generation);
    }

    // ─────────────────────────────────────────────
    //  Unit 4: Create Gen-0 CryptoKitties
    // ─────────────────────────────────────────────

    /**
     * @notice Owner-only function to mint a gen-0 kitty with arbitrary genes.
     * @param _genes 256-bit DNA. Use `encodeGenes()` helper off-chain.
     */
    function createGen0Kitty(uint256 _genes)
        external
        onlyOwner
        whenNotPaused
        returns (uint256)
    {
        require(gen0Count < GEN0_LIMIT, "CryptoKitty: gen-0 cap reached");
        gen0Count++;
        return _createKitty(_genes, 0, 0, 0, msg.sender);
    }

    /**
     * @notice Owner convenience: batch-mint gen-0 kitties.
     * @param _genesArray Array of 256-bit DNA values (max 20 per call)
     */
    function batchCreateGen0(uint256[] calldata _genesArray)
        external
        onlyOwner
        whenNotPaused
    {
        uint256 len = _genesArray.length;
        require(len > 0 && len <= 20, "CryptoKitty: batch size 1-20");
        require(gen0Count + len <= GEN0_LIMIT, "CryptoKitty: gen-0 cap exceeded");
        for (uint256 i = 0; i < len; ) {
            gen0Count++;
            _createKitty(_genesArray[i], 0, 0, 0, msg.sender);
            unchecked { ++i; }
        }
    }

    // ─────────────────────────────────────────────
    //  Unit 5 & 6: Breeding (Sections 1 & 2)
    // ─────────────────────────────────────────────

    /**
     * @notice Breed two kitties you own to produce an offspring.
     *
     * Unit 5 – Section 1: validate ownership, cooldowns, and fee.
     * Unit 6 – Section 2: mix genes and mint offspring.
     *
     * @param _mumId matron token-id
     * @param _dadId sire   token-id
     * @return offspringId the newly minted kitty token-id
     */
    function breed(uint256 _mumId, uint256 _dadId)
        external
        payable
        nonReentrant
        whenNotPaused
        returns (uint256 offspringId)
    {
        // ── Unit 5, Section 1: validations ──────────────────────────────
        require(ownerOf(_mumId) == msg.sender, "CryptoKitty: not mum owner");
        require(ownerOf(_dadId) == msg.sender, "CryptoKitty: not dad owner");
        require(_mumId != _dadId,              "CryptoKitty: self-breeding");
        require(msg.value >= breedingFee,       "CryptoKitty: insufficient fee");

        Kitty storage mum = kitties[_mumId];
        Kitty storage dad = kitties[_dadId];

        require(!mum.isGestating, "CryptoKitty: mum is gestating");
        require(!dad.isGestating, "CryptoKitty: dad is gestating");
        require(
            block.timestamp >= mum.cooldownEnd,
            "CryptoKitty: mum cooldown active"
        );
        require(
            block.timestamp >= dad.cooldownEnd,
            "CryptoKitty: dad cooldown active"
        );

        emit BreedingInitiated(_mumId, _dadId, msg.sender);

        // ── Unit 6, Section 2: gene mixing & offspring creation ──────────
        uint16 offspringGen = _max(mum.generation, dad.generation) + 1;

        // Apply cooldowns to parents
        uint256 mumCooldown = _getCooldownDuration(mum.generation);
        uint256 dadCooldown = _getCooldownDuration(dad.generation);
        mum.cooldownEnd  = uint64(block.timestamp + mumCooldown);
        dad.cooldownEnd  = uint64(block.timestamp + dadCooldown);
        mum.isGestating  = false; // resolved immediately (simplified model)
        dad.isGestating  = false;

        // Mix genes: pseudo-random recombination
        uint256 childGenes = _mixGenes(mum.genes, dad.genes, _mumId, _dadId);

        offspringId = _createKitty(childGenes, _mumId, _dadId, offspringGen, msg.sender);

        // Forward breeding fee to owner
        if (msg.value > 0) {
            (bool sent, ) = owner().call{value: msg.value}("");
            require(sent, "CryptoKitty: fee transfer failed");
        }
    }

    // ─────────────────────────────────────────────
    //  Gene Mixing (internal)
    // ─────────────────────────────────────────────

    /**
     * @dev Combine parents' genes trait-by-trait.
     *      Each 4-bit trait slot is inherited from either parent with
     *      a pseudo-random mutation chance (~3%).
     *
     *      ⚠ Not suitable for production randomness — use Chainlink VRF
     *        for a mainnet deployment.
     */
    function _mixGenes(
        uint256 _mumGenes,
        uint256 _dadGenes,
        uint256 _mumId,
        uint256 _dadId
    ) internal view returns (uint256 childGenes) {
        uint256 rand = uint256(
            keccak256(
                abi.encodePacked(
                    block.timestamp,
                    block.prevrandao,
                    _mumId,
                    _dadId,
                    msg.sender
                )
            )
        );

        uint256 mask = 0xF; // 4-bit mask
        for (uint256 i = 0; i < 8; ) {
            uint256 shift  = i * 4;
            uint256 mumTrait = (_mumGenes >> shift) & mask;
            uint256 dadTrait = (_dadGenes >> shift) & mask;

            uint256 selector = (rand >> (i * 8)) & 0xFF;

            uint256 trait;
            if (selector < 8) {           // ~3.1% mutation
                trait = selector & mask;  // random value 0-7 mapped to 0-7
            } else if (selector < 128) {  // ~46.5% mum
                trait = mumTrait;
            } else {                      // ~50% dad
                trait = dadTrait;
            }

            childGenes |= (trait << shift);
            unchecked { ++i; }
        }
        // Upper bits (32-255) are zeroed in offspring (reserved)
    }

    // ─────────────────────────────────────────────
    //  Helpers & Views
    // ─────────────────────────────────────────────

    /// @notice Returns all kitty data for a token
    function getKitty(uint256 _tokenId)
        external
        view
        returns (
            uint256 genes,
            uint64  birthTime,
            uint32  mumId,
            uint32  dadId,
            uint16  generation,
            bool    isGestating,
            uint64  cooldownEnd
        )
    {
        require(_exists(_tokenId), "CryptoKitty: token does not exist");
        Kitty memory k = kitties[_tokenId];
        return (
            k.genes,
            k.birthTime,
            k.mumId,
            k.dadId,
            k.generation,
            k.isGestating,
            k.cooldownEnd
        );
    }

    /// @notice Returns all kitty IDs owned by an address
    function kittiesOfOwner(address _owner)
        external
        view
        returns (uint256[] memory)
    {
        uint256 count = balanceOf(_owner);
        uint256[] memory ids = new uint256[](count);
        for (uint256 i = 0; i < count; ) {
            ids[i] = tokenOfOwnerByIndex(_owner, i);
            unchecked { ++i; }
        }
        return ids;
    }

    /// @notice Total kitties minted (equals current tokenId)
    function totalKitties() external view returns (uint256) {
        return _tokenIdCounter;
    }

    /**
     * @notice Encode 8 traits into a 256-bit gene integer (off-chain helper ABI).
     * @dev    Each trait must be in range [0, 15].
     */
    function encodeGenes(
        uint8 bodyColor,
        uint8 eyeColor,
        uint8 pattern,
        uint8 mouth,
        uint8 fur,
        uint8 eyeShape,
        uint8 stripe,
        uint8 spots
    ) external pure returns (uint256 genes) {
        genes  = uint256(bodyColor  & 0xF);
        genes |= uint256(eyeColor   & 0xF) << 4;
        genes |= uint256(pattern    & 0xF) << 8;
        genes |= uint256(mouth      & 0xF) << 12;
        genes |= uint256(fur        & 0xF) << 16;
        genes |= uint256(eyeShape   & 0xF) << 20;
        genes |= uint256(stripe     & 0xF) << 24;
        genes |= uint256(spots      & 0xF) << 28;
    }

    /**
     * @notice Decode a 256-bit gene integer into 8 trait values.
     */
    function decodeGenes(uint256 _genes)
        external
        pure
        returns (
            uint8 bodyColor,
            uint8 eyeColor,
            uint8 pattern,
            uint8 mouth,
            uint8 fur,
            uint8 eyeShape,
            uint8 stripe,
            uint8 spots
        )
    {
        bodyColor = uint8(_genes       & 0xF);
        eyeColor  = uint8(_genes >> 4  & 0xF);
        pattern   = uint8(_genes >> 8  & 0xF);
        mouth     = uint8(_genes >> 12 & 0xF);
        fur       = uint8(_genes >> 16 & 0xF);
        eyeShape  = uint8(_genes >> 20 & 0xF);
        stripe    = uint8(_genes >> 24 & 0xF);
        spots     = uint8(_genes >> 28 & 0xF);
    }

    // ─────────────────────────────────────────────
    //  Admin
    // ─────────────────────────────────────────────

    function setBreedingFee(uint256 _fee) external onlyOwner {
        emit BreedingFeeUpdated(breedingFee, _fee);
        breedingFee = _fee;
    }

    function pause()   external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    function withdraw() external onlyOwner nonReentrant {
        uint256 balance = address(this).balance;
        require(balance > 0, "CryptoKitty: nothing to withdraw");
        (bool sent, ) = owner().call{value: balance}("");
        require(sent, "CryptoKitty: withdraw failed");
    }

    // ─────────────────────────────────────────────
    //  Internal utilities
    // ─────────────────────────────────────────────

    function _getCooldownDuration(uint16 generation) internal view returns (uint256) {
        uint256 idx = generation >= cooldowns.length ? cooldowns.length - 1 : generation;
        return cooldowns[idx];
    }

    function _max(uint16 a, uint16 b) internal pure returns (uint16) {
        return a > b ? a : b;
    }

    // ─────────────────────────────────────────────
    //  ERC721 overrides (required by Solidity)
    // ─────────────────────────────────────────────

    function _update(
        address to,
        uint256 tokenId,
        address auth
    ) internal override(ERC721, ERC721Enumerable) returns (address) {
        return super._update(to, tokenId, auth);
    }

    function _increaseBalance(address account, uint128 value)
        internal
        override(ERC721, ERC721Enumerable)
    {
        super._increaseBalance(account, value);
    }

    function tokenURI(uint256 tokenId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (string memory)
    {
        return super.tokenURI(tokenId);
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721Enumerable, ERC721URIStorage)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }

    function _exists(uint256 tokenId) internal view returns (bool) {
        return _ownerOf(tokenId) != address(0);
    }
}
