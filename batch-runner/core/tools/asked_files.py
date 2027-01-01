"""Which kinds of file each GDPval task asks for, in its text or its checklist.

The selector used to work this out with patterns over the task text and the
checklist, and where several files fitted it preferred a PDF. Read over the
answers of three full runs, that left the file a task asks for unseen in 39
answers: the PowerPoint deck beside its PDF copy, the second of two requested
documents, an email beside a workbook. A table says it once, can be checked by
reading, and is the same for every model.

How it was made (2027-01-01): two readers, both AI models, went through all 220
tasks, and neither saw what the other wrote. They had the sentences of the task
text and the lines of the checklist that speak of files, and no answer, score
or model name. Long lists and long sentences were cut; a program then searched
the cut parts for the names of file types, and what it found changed no row.
They agreed on 218 rows; on the other two both readings are kept. For 29 tasks
only the checklist names the kind, so "asks for" means: in the task or in its
checklist. Kinds only: nothing here quotes either.

How to read a row: things to hand in are joined by `` + ``, kinds that serve
equally well for one thing by ``/``, and ``(+ ...)`` names helper files the
task itself asks for. ``any`` is a thing whose form is left open. Tasks that
name no kind at all have no row, and the selector's choice stands for them. An
``email`` may come as a document of any kind if none was saved as an email.

A solving model never sees this file: ``solver_key_lock`` closes this folder.
"""

from __future__ import annotations

import re
from typing import Dict, FrozenSet, NamedTuple, Optional, Tuple

KINDS: Dict[str, FrozenSet[str]] = {
    "word": frozenset({".docx", ".doc"}),
    "pdf": frozenset({".pdf"}),
    "excel": frozenset({".xlsx", ".xls", ".xlsm"}),
    "powerpoint": frozenset({".pptx", ".ppt"}),
    "csv": frozenset({".csv"}),
    "text": frozenset({".txt"}),
    "markdown": frozenset({".md"}),
    "email": frozenset({".eml", ".msg"}),
    "zip": frozenset({".zip"}),
    "image": frozenset({".png", ".jpg", ".jpeg", ".webp", ".gif", ".tif", ".tiff"}),
    "audio": frozenset({".mp3", ".wav", ".m4a", ".flac", ".ogg", ".aac"}),
    "video": frozenset({".mp4", ".mov"}),
    "code": frozenset({".py", ".sql", ".ts", ".tsx", ".js", ".tf", ".sh", ".r", ".overpassql"}),
    "notebook": frozenset({".ipynb"}),
    "json": frozenset({".json"}),
    "yaml": frozenset({".yaml", ".yml"}),
    "cad": frozenset({".step", ".stp"}),
}
#: Of these a thing whose form is left open can be made.
WRITTEN: FrozenSet[str] = (
    KINDS["word"] | KINDS["pdf"] | KINDS["powerpoint"] | KINDS["email"] | KINDS["markdown"] | KINDS["text"]
)
ANY = "any"


class AskedFiles(NamedTuple):
    """What a task asks for: one set of kinds per thing, and helper kinds."""

    things: Tuple[FrozenSet[str], ...]
    helpers: FrozenSet[str]


_ROWS: Dict[str, str] = {
    "01d7e53e-0513-4109-a242-8ccaf442cd21": "word",
    "02314fc6-a24e-42f4-a8cd-362cae0f0ec1": "pdf",
    "02aa1805-c658-4069-8a6a-02dec146063a": "excel + email",
    "0353ee0c-18b5-4ad3-88e8-e001d223e1d7": "pdf",
    "0419f1c3-d669-45d0-81cd-f4d5923b06a5": "word",
    "045aba2e-4093-42aa-ab7f-159cc538278c": "pdf + pdf + pdf",
    "05389f78-589a-473c-a4ae-67c61050bfca": "word + word",
    "0e386e32-df20-4d1f-b536-7159bc409ad5": "zip (+ code)",
    "0e4fe8cd-16d0-4f41-8247-6385b4762582": "excel",
    "0ec25916-1b5c-4bfe-93d3-4e103d860f3a": "pdf",
    "0ed38524-a4ad-405f-9dee-7b2252659aad": "pdf + pdf",
    "0fad6023-767b-42c1-a1b3-027cd4f583cb": "excel",
    "105f8ad0-8dd2-422f-9e88-2be5fbd2b215": "excel",
    "1137e2bb-bdf9-4876-b572-f29b7de5e595": "excel + word",
    "11593a50-734d-4449-b5b4-f8986a133fd8": "pdf + pdf",
    "116e791e-890c-42b1-ba90-1db02e8bfd45": "pdf",
    "11dcc268-cb07-4d3a-a184-c6d7a19349bc": "excel",
    "11e1b169-5fb6-4d79-8a83-82ddf4987a85": "pdf",
    "15d37511-75c5-4c7f-81f1-16e00c0d95f3": "excel/csv",
    "15ddd28d-8445-4baa-ac7f-f41372e1344e": "word/pdf",
    "17111c03-aac7-45c2-857d-c06d8223d6ad": "pdf + excel",
    "1752cb53-5983-46b6-92ee-58ac85a11283": "excel + email",
    "19403010-3e5c-494e-a6d3-13594e99f6af": "excel",
    "1a78e076-445e-4c5d-b8ce-387d2fe5e715": "word",
    "1aecc095-4d76-4b89-b752-1a0f870502cd": "word + word + email",
    "1b1ade2d-f9f6-4a04-baa5-aa15012b53be": "word",
    "1b9ec237-bf9c-41f9-8fa9-0e685fcd93c6": "powerpoint",
    "1bff4551-1d54-4e37-b2e0-d5c3f2ea4a45": "pdf",
    "1d4672c8-b0a7-488f-905f-9ab4e25a19f7": "excel + pdf",
    "1e5a1d7f-12c1-48c6-afd9-82257b3f2409": "word",
    "211d0093-2c64-4bd0-828c-0201f18924e7": "pdf",
    "22c0809b-f8db-489e-93b3-b4da225e3e0e": "pdf",
    "24d1e93f-9018-45d4-b522-ad89dfd78079": "excel",
    "2696757c-1f8a-4959-8f0d-f5597b9e70fc": "pdf",
    "27e8912c-8bd5-44ba-ad87-64066ea05264": "pdf + word",
    "2c249e0f-4a8c-4f8e-b4f4-6508ba29b34f": "yaml + text",
    "2d06bc0a-89c6-4e89-9417-5ffe725c1bc6": "word",
    "2ea2e5b5-257f-42e6-a7dc-93763f28b19d": "powerpoint",
    "2fa8e956-7b35-4c13-95dc-027f02be318b": "word",
    "327fbc21-7d26-4964-bf7c-f4f41e55c54d": "excel",
    "3600de06-3f71-4e48-9480-e4828c579924": "powerpoint",
    "36d567ba-e205-4313-9756-931c6e4691fe": "word",
    "38889c3b-e3d4-49c8-816a-3cc8e5313aba": "zip",
    "3940b7e7-ec4f-4cea-8097-3ab4cfdcaaa6": "pdf",
    "3a4c347c-4aec-43c7-9a54-eb1f816ab1f9": "word",
    "3baa0009-5a60-4ae8-ae99-4955cb328ff3": "pdf + image",
    "3c19c6d1-672c-467a-8437-6fe21afb8eae": "powerpoint",
    "3f625cb2-f40e-4ead-8a97-6924356d5989": "pdf",
    "3f821c2d-ab97-46ec-a0fb-b8f73c2682bc": "excel",
    "401a07f1-d57e-4bb0-889b-22de8c900f0e": "word",
    "403b9234-6299-4b5f-a106-70c1bc11ec4c": "powerpoint",
    "40a8c4b1-b169-4f92-a38b-7f79685037ec": "excel",
    "40a99a31-42d6-4f23-b3ec-8f591afe25b6": "excel + image + pdf",
    "4122f866-01fa-400b-904d-fa171cdab7c7": "zip/code (+ code, markdown)",
    "41f6ef59-88c9-4b2c-bcc7-9ceb88422f48": "excel + word",
    "43dc9778-450b-4b46-b77e-b6d82b202035": "pdf",
    "4520f882-715a-482d-8e87-1cb3cbdfe975": "excel",
    "45c6237b-f9c9-4526-9a8d-6a5c404624ec": "powerpoint/pdf",
    "46b34f78-6c06-4416-87e2-77b6d8b20ce9": "word",
    "46bc7238-3501-4839-b989-e2bd47853676": "pdf",
    "46fc494e-a24f-45ce-b099-851d5c181fd4": "pdf",
    "476db143-163a-4537-9e21-fe46adad703b": "pdf + pdf",
    "47ef842d-8eac-4b90-bda8-dd934c228c96": "excel",
    "4b894ae3-1f23-4560-b13d-07ed1132074e": "audio",
    "4b98ccce-9e42-44e9-9115-6fc3e79de288": "excel + word/pdf + word/pdf",
    "4c18ebae-dfaa-4b76-b10c-61fcdf26734c": "word + excel",
    "4c4dc603-c21c-4284-8fb1-1b827c1fddf4": "pdf",
    "4d1a8410-e9c5-4be5-ab43-cc55563c594c": "word + word + word",
    "4d61a19a-8438-4d4c-9fc2-cf167e36dcd6": "excel + powerpoint",
    "4de6a529-4f61-41a1-b2dc-64951ba03457": "pdf",
    "5349dd7b-bf0a-4544-9a17-75b7013767e6": "excel",
    "552b7dd0-96f4-437c-a749-0691e0e4b381": "powerpoint",
    "55ddb773-23a4-454c-8704-d432fe1b99d9": "pdf",
    "575f8679-b4c1-47a2-8e96-d570d4ed9269": "word",
    "57b2cdf2-ad62-4591-aa91-aad489740320": "pdf",
    "58ac1cc5-5754-4580-8c9c-8c67e1a9d619": "pdf + word + email + any",
    "5a2d70da-0a42-4a6b-a3ca-763e03f070a5": "excel + excel",
    "5ad0c554-a7a2-48cd-b41a-ebc1bff4a9de": "word",
    "5d0feb24-e8b6-4ace-b64f-d5cd1a8b563d": "word",
    "5e2b6aab-f9fb-4dd6-a1a5-874ef1743909": "cad/zip + pdf",
    "5f6c57dd-feb6-4e70-b152-4969d92d1608": "excel",
    "60221cd0-686e-4a08-985e-d9bb2fa18501": "pdf",
    "6074bba3-7e3a-4b1c-b8c6-a15bb6695c3b": "pdf",
    "61717508-4df7-41be-bf97-318dfb2475c0": "pdf + pdf",
    "61b0946a-5c1c-4bf6-8607-84d7c7e0dfe0": "word",
    "61e7b9c6-0051-429f-a341-fda9b6578a84": "excel",
    "61f546a8-c374-467f-95cc-d0d9b5656eb6": "pdf",
    "6241e678-4ba3-4831-b3c7-78412697febc": "pdf",
    "62f04c2f-e0f7-4710-876c-54ee9c2e8256": "word + excel",
    "6436ff9e-c5f2-47ba-9aaa-49d89b0594ab": "word",
    "650adcb1-ed19-4f88-8117-77640f7b94b6": "excel",
    "664a42e5-3240-413a-9a57-ea93c6303269": "powerpoint",
    "68d8d901-dd0b-4a7e-bf9a-1074fddf1a96": "excel",
    "6974adea-8326-43fa-8187-2724b15d9546": "word",
    "69a8ef86-4e69-4fe2-9168-080f1e978e67": "word + word",
    "6a900a40-8d2b-4064-a5b1-13a60bc173d8": "excel",
    "6d2c8e55-fe20-45c6-bdaf-93e676868503": "excel + pdf + email",
    "6dcae3f5-bf1c-48e0-8b4b-23e6486a934c": "excel + word",
    "7151c60a-d4cb-4fc4-8169-3d4cb446e6b9": "word + word",
    "74d6e8b0-f334-4e7e-af55-c095d5d4d1a6": "word",
    "74ed1dc7-1468-48a8-9071-58775c0d667a": "word",
    "75401f7c-396d-406d-b08e-938874ad1045": "video",
    "76418a2c-a3c0-4894-b89d-2493369135d9": "excel",
    "76d10872-9ffa-4ede-83ee-e0f1ec5e2b8d": "pdf",
    "772e7524-174e-4c88-957e-6e510b61ea69": "pdf",
    "788d2bc6-82df-4dc7-8467-a0f31405dc14": "pdf",
    "7b08cd4d-df60-41ae-9102-8aaa49306ba2": "excel",
    "7bbfcfe9-132d-4194-82bb-d6f29d001b01": "excel",
    "7d7fc9a7-21a7-4b83-906f-416dea5ad04f": "excel",
    "7de33b48-5163-4f50-b5f3-8deea8185e57": "zip (+ code, json, markdown)",
    "7ed932dd-244f-4d61-bf02-1bc3bab1af14": "excel",
    "8077e700-2b31-402d-bd09-df4d33c39653": "pdf",
    "8079e27d-b6f3-4f75-a9b5-db27903c798d": "excel",
    "81db15ff-ceea-4f63-a1cd-06dc88114709": "excel + any",
    "8314d1b1-5b0f-42a4-b5d5-91c0867b0913": "word",
    "8384083a-c31b-4194-80ba-4d335a444918": "pdf",
    "83d10b06-26d1-4636-a32c-23f92c57f30b": "excel",
    "84322284-5c2c-4873-b507-b147449d209d": "pdf",
    "854f3814-681c-4950-91ac-55b0db0e3781": "markdown + code/text/markdown",
    "85d95ce5-b20c-41e2-834e-e788ce9622b6": "pdf",
    "87da214f-fd92-4c58-9854-f4d0d10adce0": "powerpoint/pdf",
    "8a7b6fca-60cc-4ae3-b649-971753cbf8b9": "pdf",
    "8c823e32-537c-42b2-84ba-635d63c2853a": "pdf",
    "8c8fc328-69fc-4559-a13f-82087baef0a1": "word",
    "8f9e8bcd-6102-40da-ab76-23f51d8b21fa": "word",
    "90edba97-74f0-425a-8ff6-8b93182eb7cb": "excel",
    "90f37ff3-e4ed-4a0b-94bb-bed0f7def1ef": "pdf",
    "91060ff0-3eb5-4ddf-9edb-f6758b95499e": "pdf",
    "93b336f3-61f3-4287-86d2-87445e1e0f90": "word",
    "94925f49-36bc-42da-b45b-61078d329300": "pdf + pdf",
    "99ac6944-4ec6-4848-959c-a460ac705c6f": "pdf",
    "9a0d8d36-6233-4c76-9107-0d1f783c7340": "powerpoint",
    "9a8c8e28-ce76-408b-83c3-488422892e58": "pdf + pdf + pdf",
    "9e39df84-ac57-4c9b-a2e3-12b8abf2c797": "excel",
    "9e8607e7-a38a-491f-ace1-e5ea7dc477cb": "pdf",
    "9efbcd35-186d-49b6-ac24-28ee2bc9a263": "word",
    "a0552909-bc66-4a3a-8970-ee0d17b49718": "excel + excel + excel + word + word + word",
    "a079d38f-c529-436a-beca-3e291f9e62a3": "excel",
    "a0ef404e-82a6-4507-bff1-633d7c8e0004": "word",
    "a10ec48c-168e-476c-8fe3-23b2a5f616ac": "word",
    "a1963a68-1bea-4bb1-b7e0-145c92a57449": "pdf",
    "a328feea-47db-4856-b4be-2bdc63dd88fb": "word",
    "a45bc83b-22f9-4def-8d89-9c5661b2b86f": "word + pdf + word",
    "a46d5cd2-55fe-48fa-a4c6-6aaf6b9991b5": "pdf",
    "a4a9195c-5ebe-4b8d-a0c2-4a6b7a49da8b": "word",
    "a69be28f-9a84-47c9-992e-b90446cdca9d": "pdf",
    "a73fbc98-90d4-4134-a54f-2b1d0c838791": "excel + pdf + pdf",
    "a74ead3b-f67d-4b1c-9116-f6bb81b29d4f": "powerpoint + powerpoint",
    "a941b6d8-4289-4500-b45a-f8e4fc94a724": "video",
    "a95a5829-34bb-40f3-993b-558aed6dcdef": "word/pdf",
    "a99d85fc-eff8-48d2-a7d4-42a75d62f18d": "excel",
    "aa071045-bcb0-4164-bb85-97245d56287e": "word + excel",
    "aad21e4c-1d43-45fc-899a-97754a1b1b63": "word",
    "ab81b076-e5d8-473a-9bdb-7ea7c38f6ebc": "pdf",
    "ae0c1093-5ea8-4b84-a81e-53ebf7a4321d": "pdf + pdf",
    "afe56d05-dac8-47d7-a233-ad1d035ca5bd": "word",
    "b1a79ce1-86b0-41fb-97dc-9206dfd7b044": "image",
    "b3573f20-5d3e-4954-948f-9461fda693d2": "pdf",
    "b39a5aa7-cd1b-47ad-b249-90afd22f8f21": "excel",
    "b57efde3-26d6-4742-bbff-2b63c43b4baa": "excel",
    "b5d2e6f1-62a2-433a-bcdd-95b260cdd860": "excel",
    "b78fd844-db76-448e-a783-5e9877cb74c2": "pdf",
    "b7a5912e-0e63-41f5-8c22-9cdb8f46ab01": "excel",
    "b9665ca1-4da4-4ff9-86f2-40b9a8683048": "pdf",
    "bb499d9c-0263-4684-9238-75e8e86077b1": "word",
    "bb863dd9-31c2-4f64-911a-ce11f457143b": "excel",
    "bbe0a93b-ebf0-40b0-98dc-8d9243099034": "pdf + pdf + pdf",
    "bd72994f-5659-4084-9fab-fc547d1efe3b": "pdf + email",
    "be830ca0-b352-4658-a5bd-57139d6780ba": "powerpoint",
    "bf68f2ad-eac5-490a-adec-d847eb45bd6f": "excel + any",
    "c2e8f271-7858-412f-b460-472463ad81d9": "word",
    "c3525d4d-2012-45df-853e-2d2a0e902991": "excel + word",
    "c357f0e2-963d-4eb7-a6fa-3078fe55b3ba": "excel",
    "c44e9b62-7cd8-4f72-8ad9-f8fbddb94083": "pdf + excel + word",
    "c6269101-fdc8-4602-b345-eac7597c0c81": "powerpoint",
    "c657103b-b348-4496-a848-b2b7165d28b2": "powerpoint + excel",
    "c7d83f01-2874-4876-b7fd-52582ec99e1a": "notebook (+ csv)",
    "c94452e4-39cd-4846-b73a-ab75933d1ad7": "video",
    "c9bf9801-9640-45fa-8166-1ab01f2d98e4": "word + word + word + word",
    "cd9efc18-d14a-4f69-8531-5d178a08084d": "pdf",
    "ce864f41-8584-49ba-b24f-9c9104b47bf0": "excel + any",
    "cebf301e-5ea7-41ae-b117-ad8f43e7ac22": "word",
    "cecac8f9-8203-4ebd-ad49-54436a8c4171": "pdf + pdf",
    "d025a41c-c439-4ee1-bc79-dd5c94b27a2d": "word",
    "d3d255b2-f5f2-4841-9f62-2083ec9ef3da": "pdf",
    "d7cfae6f-4a82-4289-955e-c799dfe1e0f4": "excel",
    "dd724c67-8118-4b99-ab50-4761af705c3b": "excel",
    "dfb4e0cd-a0b7-454e-b943-0dd586c2764c": "excel",
    "e14e32ba-d310-4d45-9b8a-6d73d0ece1ae": "word",
    "e21cd746-404d-4602-b9d2-01d2812c5b87": "pdf",
    "e222075d-5d62-4757-ae3c-e34b0846583b": "video",
    "e4f664ea-0e5c-4e4e-a0d3-a87a33da947a": "pdf",
    "e6429658-4de1-42dd-a9e0-2d2b9b02fb10": "word + pdf",
    "e996036e-8287-4e7f-8d0a-90a57cb53c45": "excel",
    "eb54f575-93f9-408b-b9e0-f1208a0b6759": "pdf",
    "ec2fccc9-b7f6-4c73-bf51-896fdb433cec": "word",
    "ec591973-04d5-48c0-981c-1ab2fcec2dc1": "powerpoint",
    "ed2bc14c-99ac-4a2a-8467-482a1a5d67f3": "word",
    "ee09d943-5a11-430a-b7a2-971b4e9b01b5": "excel",
    "ef8719da-18e5-4bfe-b986-399652d77376": "word",
    "efca245f-c24f-4f75-a9d5-59201330ab7a": "excel + any",
    "f1be6436-ffff-4fee-9e66-d550291a1735": "word",
    "f2986c1f-2bbf-4b83-bc93-624a9d617f45": "excel",
    "f3351922-dbdd-45da-85c5-e7110696bbe5": "email",
    "f5d428fd-b38e-41f0-8783-35423dab80f6": "pdf",
    "f841ddcf-2a28-4f6d-bac3-61b607219d3e": "excel",
    "f84ea6ac-8f9f-428c-b96c-d0884e30f7c7": "word",
    "f9a1c16c-53fd-4c8f-88cc-5c325ec2f0bb": "pdf",
    "f9f82549-fdde-4462-aff8-e70fba5b8c66": "pdf + powerpoint/pdf",
    "fccaa4a1-1c39-49ac-b701-55361a19966b": "pdf",
    "fd3ad420-6f7d-43b1-a990-c0c5c047d071": "pdf",
    "fe0d3941-e32c-4bf1-a643-b566d2b4cb3c": "powerpoint + pdf",
    "feb5eefc-39f1-4451-9ef9-bffe011b71dd": "pdf",
    "ff85ee58-bc9f-4aa2-806d-87edeabb1b81": "audio",
    "ffed32d8-d192-4e3f-8cd4-eda5a730aec3": "pdf",
}


def asked_files(task_id: str) -> Optional[AskedFiles]:
    """The row of a task, or None where the task names no kind of file."""
    row = _ROWS.get(task_id)
    if row is None:
        return None
    wanted, _, helpers = row.partition(" (+ ")
    return AskedFiles(
        things=tuple(frozenset(thing.split("/")) for thing in wanted.split(" + ")),
        helpers=frozenset(re.findall(r"[a-z]+", helpers)),
    )


def extensions(kinds: FrozenSet[str]) -> FrozenSet[str]:
    """Every file ending that serves a thing of these kinds."""
    if ANY in kinds:
        return WRITTEN
    return frozenset().union(*(KINDS[kind] for kind in kinds))
