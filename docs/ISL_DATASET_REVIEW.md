# ISL dataset review and release policy

This project starts with Indian Sign Language (ISL), but it must not treat any one dataset or regional signer group as a complete representation of ISL. The current browser recognizer uses 21 hand landmarks and a single-frame distance classifier; it is not yet a temporal, facial-expression, body-pose, or grammar-aware ISL translator.

## Candidate sources reviewed

### 1. INCLUDE — Indian Sign Language Recognition

- Source: [AI4Bharat INCLUDE dataset](https://huggingface.co/datasets/ai4bharat/INCLUDE)
- Scope: isolated ISL word-sign videos; the public dataset card describes 263 word signs and 15 categories, with a published train/test split.
- Data type: videos. The current app needs 21-point hand landmark samples, so an extraction/normalization step and a temporal model are required before this dataset can train the current app.
- Attribution: cite Sridhar et al., *INCLUDE: A Large Scale Dataset for Indian Sign Language Recognition*, ACM Multimedia 2020, DOI https://doi.org/10.1145/3394171.3413528.
- Licensing: verify the exact license attached to the source archive/version being downloaded and preserve all attribution. Do not assume a mirrored copy has the same license as the original release.

### 2. ISL-CSLTR — continuous sentence-level ISL corpus

- Source: [Mendeley Data — ISL-CSLTR](https://data.mendeley.com/datasets/kcmpdxky7p/1)
- Scope: 700 annotated videos covering 100 spoken-language sentences, 18,863 sentence-level frames, and 1,036 word-level images from seven signers. The dataset page describes sentence-level labels and temporal boundaries.
- License: the Mendeley record lists **CC BY 4.0**. Preserve attribution and the dataset DOI (10.17632/kcmpdxky7p.1) in any derived model documentation and redistribution.
- Compatibility: this is the clearest currently identified openly licensed continuous-ISL candidate, but its signer count and vocabulary are too limited to justify broad real-world translation claims. Use it for an initial research baseline and temporal-pipeline validation only.

### 3. FDMSE-ISL — large multi-view isolated-sign dataset

- Source: [FDMSE-ISL, RKMVERI](https://cs.rkmvu.ac.in/~isl/dataset.html)
- Scope: 40,033 isolated sign videos across 2,002 signs and 57 categories, recorded from 20 deaf native ISL signers; the dataset reports signer-independent train/validation/test splits.
- Access/licensing: synchronized video feeds are available for research use upon request and subject to approval. No public commercial license is stated on the dataset page. Request written permission before using it in a distributed product or training a model intended for commercial deployment.

### 4. ISL500 / ISL-DATA

- Source: [ISL500/ISL-DATA on Hugging Face](https://huggingface.co/datasets/ISL500/ISL-DATA)
- Scope: the dataset card describes 500 ISL words across 15 signers, with videos, MediaPipe landmark extraction in HDF5, pose data, and person-dependent train/test mappings.
- Licensing: the dataset card says research and academic use only and asks users to contact the authors about commercial use. Do not bundle it into a public or commercial deployment without written permission.

### 5. Dataset of Common Phrases in ISL

- Source: [Mendeley Data — Dataset of Common phrases in Indian Sign Language](https://data.mendeley.com/datasets/y8vg69brn2/1)
- Scope: 40 static phrase/sign classes with 30 images per class. It does not provide continuous dynamic signing.
- License: the Mendeley record lists CC BY 4.0; preserve attribution and confirm the current record/license before redistribution.
- Compatibility: images alone do not provide the 21-point temporal landmarks required by the current recognition pipeline.

## Release decision

- No third-party dataset or videos have been copied into this repository.
- No dataset has been imported into the PocketBase public sign library.
- The shared `sign_library` must contain only entries reviewed by an ISL content owner and labelled with source, license, language/region, and review status.
- Keep imported or experimental entries unpublished until their provenance and signing accuracy are verified.
- The current speech-to-sign cue feature must remain labelled as a reference aid, not an authoritative translation.
- A production-grade ISL model needs signer-diverse recordings, temporal hand/body/face features, a validated gloss/translation mapping, signer-independent evaluation, and consent/attribution records.

## Recommended next technical stage

1. Obtain a clearly licensed dataset version and preserve its license and citation.
2. Build a separate offline preprocessing/training pipeline; never upload source videos to PocketBase.
3. Extract normalized temporal features locally, retaining both hands, body position, and non-manual features where permitted by the source.
4. Evaluate with signer-independent splits and report per-class precision/recall/F1, confusion matrix, and an explicit unknown/low-confidence class.
5. Export only approved model artifacts and reviewed sign-library references to the app. Do not claim translation accuracy from training-set results.
