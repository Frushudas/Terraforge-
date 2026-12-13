# Terraforge reading reward codes

Complete a reading session outside the game with any book. Generate a fresh code for the agreed points and enter it in **Pause → Redeem Code**. Terraforge verifies the code locally, grants Research Points, and stores its redemption in the world save. Exporting and importing the world carries that history with it.

## Generate a code

Codes use the format `TF1-PP-NNNNNNNN-CCCC`.

1. Use 100 points for a completed chapter. The game also accepts smaller whole rewards from 1 to 99 points. Convert the reward to uppercase base 36 and pad it to two digits. For example, 100 becomes `2S`, and 12 becomes `0C`.
2. Choose a fresh eight-character nonce from the ASCII alphabet `0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ`. Keep it distinct from every nonce previously issued.
3. Join the version, points field, and nonce with hyphens. For the example nonce `7KF03D9P`, the body is `TF1-0C-7KF03D9P`.
4. Compute CRC-16/CCITT-FALSE over the ASCII body, using polynomial `0x1021`, initial value `0xFFFF`, no bit reflection, and final XOR `0x0000`. Format the result as four uppercase hexadecimal digits. Append it after a hyphen.

For example, `TF1-2S-CHAP0001-E589` grants 100 points. `TF1-0C-7KF03D9P-3ED9` grants 12 points, and the previous 60-point example `TF1-1O-ABCD1234-894D` still works. Use a fresh nonce for every chapter.

From the project directory, Node.js can generate the same example.

```bash
node --input-type=module -e "import { makeReadingCode } from './js/research.js'; console.log(makeReadingCode(12, '7KF03D9P'))"
```

An external reading assistant can use those same steps to issue a fresh code after a session. The format applies regardless of the book title or subject. Reuse the printed codes only to test redemption in a fresh world.

## Validation and trust

The verifier accepts upper or lower case and ignores whitespace. Each nonce can be redeemed once per world history, even if a later code uses the same nonce with a different reward. The checksum catches many typing errors. Codes and saves are local to the player, and the published algorithm lets anyone generate a valid code. Use codes as a personal record of completed reading sessions.
