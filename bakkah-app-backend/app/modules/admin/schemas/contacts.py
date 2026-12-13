from pydantic import BaseModel, field_validator


class ContactUpdate(BaseModel):
    service_name: str
    email: str
    phone: str

    @field_validator("service_name", "email", "phone", mode="before")
    @classmethod
    def strip_strings(cls, v):
        return v.strip() if isinstance(v, str) else v


class ContactResponse(BaseModel):
    service_name: str
    email: str
    phone: str