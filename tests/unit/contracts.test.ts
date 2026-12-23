import { loadRawDataset } from "@/lib/data/load";
import { createRepository } from "@/lib/data/repository";
import { FileEditorialStore } from "@/lib/editorial/store";
import { editorialStoreContract } from "../contract/editorial-store";
import { repositoryContract } from "../contract/repository";

repositoryContract("seed files", async () => createRepository(loadRawDataset()));
editorialStoreContract("files", () => new FileEditorialStore(process.env.AEIA_EDITORIAL_DIR!));
