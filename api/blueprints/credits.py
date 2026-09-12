from flask import Blueprint, request, jsonify
from models import db, Credit, CreditPayment

bp = Blueprint("credits", __name__, url_prefix="/api/credits")


@bp.route("", methods=["GET"])
def list_all():
    items = Credit.query.all()
    # Auto-corrige valores em falta dessincronizados (ex: 2 prestações no mesmo mês)
    changed = False
    for c in items:
        if c.payments:
            expected = max(0, c.total_amount - sum(p.amount for p in c.payments))
            if abs((c.remaining_amount or 0) - expected) > 0.009:
                c.remaining_amount = expected
                changed = True
    if changed:
        db.session.commit()
    return jsonify([i.to_dict() for i in items])


@bp.route("", methods=["POST"])
def create():
    data = request.get_json()
    item = Credit(
        name=data["name"],
        total_amount=data["totalAmount"],
        remaining_amount=data["remainingAmount"],
        monthly_payment=data["monthlyPayment"],
        interest_rate=data["interestRate"],
        start_date=data["startDate"],
        end_date=data["endDate"],
    )
    db.session.add(item)
    db.session.commit()
    return jsonify(item.to_dict()), 201


@bp.route("/<item_id>", methods=["DELETE"])
def delete(item_id):
    item = Credit.query.get_or_404(item_id)
    db.session.delete(item)
    db.session.commit()
    return "", 204


def _recalc_remaining(credit):
    """Recalcula o valor em falta a partir da soma de todos os pagamentos."""
    rows = db.session.query(CreditPayment.amount).filter(CreditPayment.credit_id == credit.id).all()
    paid = sum(r[0] for r in rows)
    credit.remaining_amount = max(0, credit.total_amount - paid)
    db.session.expire(credit, ["payments"])


@bp.route("/<credit_id>/payments", methods=["POST"])
def add_payment(credit_id):
    credit = Credit.query.get_or_404(credit_id)
    data = request.get_json()
    amount = float(data["amount"])
    payment = CreditPayment(
        credit_id=credit_id,
        amount=amount,
        date=data["date"],
        note=data.get("note"),
    )
    db.session.add(payment)
    db.session.flush()
    _recalc_remaining(credit)
    db.session.commit()
    return jsonify(credit.to_dict()), 201


@bp.route("/<credit_id>/payments/<payment_id>", methods=["DELETE"])
def delete_payment(credit_id, payment_id):
    credit = Credit.query.get_or_404(credit_id)
    payment = CreditPayment.query.get_or_404(payment_id)
    db.session.delete(payment)
    db.session.flush()
    _recalc_remaining(credit)
    db.session.commit()
    return jsonify(credit.to_dict())
