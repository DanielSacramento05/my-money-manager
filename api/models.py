from flask_sqlalchemy import SQLAlchemy
import uuid

db = SQLAlchemy()


def gen_uuid():
    return str(uuid.uuid4())


class Subscription(db.Model):
    __tablename__ = "subscriptions"
    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(255), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    frequency = db.Column(db.String(20), nullable=False)  # monthly | yearly
    category = db.Column(db.String(100), nullable=False)
    next_payment = db.Column(db.String(20), nullable=False)
    active = db.Column(db.Boolean, default=True)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "amount": self.amount,
            "frequency": self.frequency,
            "category": self.category,
            "nextPayment": self.next_payment,
            "active": self.active,
        }


class Credit(db.Model):
    __tablename__ = "credits"
    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(255), nullable=False)
    total_amount = db.Column(db.Float, nullable=False)
    remaining_amount = db.Column(db.Float, nullable=False)
    monthly_payment = db.Column(db.Float, nullable=False)
    interest_rate = db.Column(db.Float, nullable=False)
    start_date = db.Column(db.String(20), nullable=False)
    end_date = db.Column(db.String(20), nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "totalAmount": self.total_amount,
            "remainingAmount": self.remaining_amount,
            "monthlyPayment": self.monthly_payment,
            "interestRate": self.interest_rate,
            "startDate": self.start_date,
            "endDate": self.end_date,
        }


class SavingsAccount(db.Model):
    __tablename__ = "savings"
    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(255), nullable=False)
    balance = db.Column(db.Float, nullable=False, default=0)
    goal = db.Column(db.Float, nullable=False)
    interest_rate = db.Column(db.Float, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "balance": self.balance,
            "goal": self.goal,
            "interestRate": self.interest_rate,
        }


class Transaction(db.Model):
    __tablename__ = "transactions"
    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    description = db.Column(db.String(255), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    type = db.Column(db.String(20), nullable=False)  # income | expense
    category = db.Column(db.String(100), nullable=False)
    date = db.Column(db.String(20), nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "description": self.description,
            "amount": self.amount,
            "type": self.type,
            "category": self.category,
            "date": self.date,
        }
