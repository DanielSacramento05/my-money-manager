from flask import Blueprint, request, jsonify
from models import db, Credit

bp = Blueprint("credits", __name__, url_prefix="/api/credits")


@bp.route("", methods=["GET"])
def list_all():
    items = Credit.query.all()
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
